// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {ERC721Holder} from "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";

// 自定义 error 替代 require 长字符串，显著减小合约字节码（EIP-170 24KB 限制）
error ZeroCreator();
error DuplicateOriginalSha256();
error ZeroPrice();
error NotTokenOwner();
error AlreadyListed();
error InvalidAuctionRange();
error ZeroDuration();
error NotListed();
error NotSeller();
error NotEscrowed();
error InsufficientPayment();
error SellerCannotBuy();
error RoyaltyMismatch();
error ProtocolTransferFailed();
error CreatorTransferFailed();
error SellerTransferFailed();
error RefundFailed();
error EmptyPublicKey();
error NoMarketplaceSale();
error NotSaleSeller();
error EmptyEncryptedKey();

/**
 * @title YonderAura
 * @notice YONDER 数字奢侈品 — Aura NFT：元数据、EIP-2981 版税、固定价与荷式拍卖二级市场。
 */
contract YonderAura is ERC721URIStorage, ERC2981, ERC721Holder, Ownable, ReentrancyGuard {
    /// @notice 与链下加密流程对应的元数据（原始摘要、密文 CID、IV、公开 manifest CID）
    /// @dev `publicManifestCid` 指向 IPFS 上可读 JSON（正文摘录、低清预览图 CID 等），供任何人阅览；密文仍在 `ipfsCid`。
    struct AuraMetadata {
        string originalSha256;
        string ipfsCid;
        string iv;
        string publicManifestCid;
        /// @notice 作品创作者地址；二级市场成交价的 7.5% 归此地址，2.5% 归 `protocolFeeRecipient`（合计 10%）。
        address creator;
    }

    /**
     * @notice 挂牌信息：固定价使用 `price`；荷式拍卖使用 `startingPrice`、`auctionMinPrice`、`auctionDuration` 与 `auctionStartTime` 线性降价。
     * @dev `price` 在固定价模式下为售价；荷式下可为 0（现价由时间函数给出）。`auctionMinPrice`/`auctionDuration` 仅在荷式下有效。
     */
    struct Listing {
        address seller;
        uint256 price;
        bool isFixedPrice;
        uint256 auctionStartTime;
        uint256 startingPrice;
        uint256 auctionMinPrice;
        uint256 auctionDuration;
        bool isListed;
    }

    /// @notice 创作者版税（EIP-2981 按 token）：750 / 10000 = 7.5%；另 2.5% 在 `buyAura` 中支付给 `protocolFeeRecipient`，合计 10%。
    uint96 private constant CREATOR_ROYALTY_BPS = 750;

    /// @notice 部署本合约时 `msg.sender`，收取每笔二级市场成交价的 2.5%。
    address public immutable protocolFeeRecipient;

    /// @notice 密文包在 Web2/CDN 上的 URL 前缀（须以 `/` 结尾或与存储键拼接时无重复斜杠）；与链下 `NEXT_PUBLIC_YONDER_STORAGE_PUBLIC_BASE` + 存储键一致。为空时回退为 `ipfs://` + 键（兼容 IPFS）。
    /// @dev Solidity 中 `string` 不能为 `immutable`（非值类型），仅在构造函数中赋值一次。
    string public tokenUriPrefix;

    uint256 private _nextTokenId;

    mapping(uint256 tokenId => AuraMetadata data) private _aura;

    /// @notice `keccak256(bytes(originalSha256))` → 是否已铸造（同一明文摘要只能上链一次）
    mapping(bytes32 shaKey => bool minted) private _shaMinted;

    mapping(uint256 tokenId => Listing listing) private _listings;

    /// @notice 当前持有者公示的 RSA 公钥（SPKI Base64），用于卖家二次加密 AES 密钥
    mapping(uint256 tokenId => string publicKey) public auraDeliveryPubKeys;

    /// @notice 卖家交付的 AES 密钥包（RSA-OAEP 密文的 IPFS CID 或 Base64）
    mapping(uint256 tokenId => string encryptedPackage) public auraEncryptedKeys;

    /// @notice 最近一次 `buyAura` 成交的卖方（挂牌删除后仍凭此校验 `deliverSecretKey`）
    mapping(uint256 tokenId => address seller) public auraLastSaleSeller;

    event AuraMinted(
        uint256 indexed tokenId,
        bytes32 indexed originalShaKey,
        string ipfsCid
    );

    event AuraListedFixed(uint256 indexed tokenId, address indexed seller, uint256 price);

    event AuraListedDutch(
        uint256 indexed tokenId,
        address indexed seller,
        uint256 startingPrice,
        uint256 minPrice,
        uint256 duration,
        uint256 startTime
    );

    event AuraSold(
        uint256 indexed tokenId,
        address indexed seller,
        address indexed buyer,
        uint256 salePrice,
        uint256 protocolWei,
        uint256 creatorWei
    );

    event AuraListingCancelled(uint256 indexed tokenId, address indexed seller);

    /// @notice 持有者登记用于接收秘密的接引公钥（仪式感链上公示）
    event DeliveryKeyRegistered(uint256 indexed tokenId, address indexed owner, string publicKey);

    /// @notice 成交卖方交付加密后的对称密钥包（与 {@link auraEncryptedKeys} 同步）
    event SecretKeyDelivered(uint256 indexed tokenId, address indexed seller, string encryptedKey);

    constructor(address initialOwner, string memory tokenUriPrefix_)
        ERC721("Yonder Aura", "AURA")
        Ownable(initialOwner)
    {
        protocolFeeRecipient = msg.sender;
        tokenUriPrefix = tokenUriPrefix_;
        _nextTokenId = 1;
    }

    /**
     * @notice 铸造 Aura；`originalSha256` 在合约内全局唯一。
     * @param creator 创作者地址；二级市场成交时该地址收取 7.5%，协议收取 2.5%（合计 10%）。
     */
    function mintAura(
        string calldata originalSha256,
        string calldata ipfsCid,
        string calldata iv,
        string calldata publicManifestCid,
        address creator
    ) external onlyOwner {
        if (creator == address(0)) revert ZeroCreator();
        bytes32 shaKey = keccak256(bytes(originalSha256));
        if (_shaMinted[shaKey]) revert DuplicateOriginalSha256();

        _shaMinted[shaKey] = true;

        uint256 tokenId = _nextTokenId++;
        _safeMint(owner(), tokenId);

        string memory uri = bytes(tokenUriPrefix).length > 0
            ? string.concat(tokenUriPrefix, ipfsCid)
            : string.concat("ipfs://", ipfsCid);
        _setTokenURI(tokenId, uri);

        _aura[tokenId] = AuraMetadata({
            originalSha256: originalSha256,
            ipfsCid: ipfsCid,
            iv: iv,
            publicManifestCid: publicManifestCid,
            creator: creator
        });

        _setTokenRoyalty(tokenId, creator, CREATOR_ROYALTY_BPS);

        emit AuraMinted(tokenId, shaKey, ipfsCid);
    }

    /**
     * @notice 以固定价挂牌：NFT 转入本合约托管。
     */
    function listFixedPrice(uint256 tokenId, uint256 price) external nonReentrant {
        if (price == 0) revert ZeroPrice();
        if (ownerOf(tokenId) != msg.sender) revert NotTokenOwner();
        if (_listings[tokenId].isListed) revert AlreadyListed();

        _safeTransfer(msg.sender, address(this), tokenId);

        _listings[tokenId] = Listing({
            seller: msg.sender,
            price: price,
            isFixedPrice: true,
            auctionStartTime: 0,
            startingPrice: 0,
            auctionMinPrice: 0,
            auctionDuration: 0,
            isListed: true
        });

        emit AuraListedFixed(tokenId, msg.sender, price);
    }

    /**
     * @notice 荷式拍卖：自 `block.timestamp` 起，价格在 `duration` 秒内从 `startingPrice` 线性降至 `minPrice`。
     */
    function listDutchAuction(
        uint256 tokenId,
        uint256 startingPrice,
        uint256 minPrice,
        uint256 duration
    ) external nonReentrant {
        if (startingPrice <= minPrice) revert InvalidAuctionRange();
        if (duration == 0) revert ZeroDuration();
        if (ownerOf(tokenId) != msg.sender) revert NotTokenOwner();
        if (_listings[tokenId].isListed) revert AlreadyListed();

        _safeTransfer(msg.sender, address(this), tokenId);

        uint256 start = block.timestamp;

        _listings[tokenId] = Listing({
            seller: msg.sender,
            price: 0,
            isFixedPrice: false,
            auctionStartTime: start,
            startingPrice: startingPrice,
            auctionMinPrice: minPrice,
            auctionDuration: duration,
            isListed: true
        });

        emit AuraListedDutch(tokenId, msg.sender, startingPrice, minPrice, duration, start);
    }

    /**
     * @notice 卖家撤回挂牌：NFT 从合约退回卖家。
     */
    function cancelListing(uint256 tokenId) external nonReentrant {
        Listing memory L = _listings[tokenId];
        if (!L.isListed) revert NotListed();
        if (L.seller != msg.sender) revert NotSeller();
        if (ownerOf(tokenId) != address(this)) revert NotEscrowed();

        delete _listings[tokenId];

        _safeTransfer(address(this), msg.sender, tokenId);

        emit AuraListingCancelled(tokenId, msg.sender);
    }

    /**
     * @notice 当前应付价（固定价或荷式线性价）。
     */
    function currentListingPrice(uint256 tokenId) public view returns (uint256) {
        Listing storage L = _listings[tokenId];
        if (!L.isListed) revert NotListed();
        if (L.isFixedPrice) {
            return L.price;
        }
        return _dutchPriceAt(L, block.timestamp);
    }

    function _dutchPriceAt(Listing storage L, uint256 t) internal view returns (uint256) {
        uint256 start = L.auctionStartTime;
        uint256 dur = L.auctionDuration;
        uint256 hi = L.startingPrice;
        uint256 lo = L.auctionMinPrice;

        if (t <= start) {
            return hi;
        }
        uint256 elapsed = t - start;
        if (elapsed >= dur) {
            return lo;
        }
        uint256 drop = ((hi - lo) * elapsed) / dur;
        return hi - drop;
    }

    function _dutchPriceFromMemory(Listing memory L, uint256 t) internal pure returns (uint256) {
        uint256 start = L.auctionStartTime;
        uint256 dur = L.auctionDuration;
        uint256 hi = L.startingPrice;
        uint256 lo = L.auctionMinPrice;

        if (t <= start) {
            return hi;
        }
        uint256 elapsed = t - start;
        if (elapsed >= dur) {
            return lo;
        }
        uint256 drop = ((hi - lo) * elapsed) / dur;
        return hi - drop;
    }

    /**
     * @notice 购买：支付 `msg.value >= 当前价`；从成交价中支付 2.5% 给协议、7.5% 给创作者（合计 10%），余款给卖家，NFT 转给买家。
     */
    function buyAura(uint256 tokenId) external payable nonReentrant {
        Listing memory L = _listings[tokenId];
        if (!L.isListed) revert NotListed();
        if (ownerOf(tokenId) != address(this)) revert NotEscrowed();

        uint256 salePrice = L.isFixedPrice
            ? L.price
            : _dutchPriceFromMemory(L, block.timestamp);

        if (msg.value < salePrice) revert InsufficientPayment();
        if (msg.sender == L.seller) revert SellerCannotBuy();

        address seller = L.seller;

        delete _listings[tokenId];

        address creator = _aura[tokenId].creator;
        if (creator == address(0)) revert ZeroCreator();

        uint256 protocolWei = (salePrice * 250) / 10_000;
        uint256 creatorWei = (salePrice * 750) / 10_000;
        (address riReceiver, uint256 riAmount) = royaltyInfo(tokenId, salePrice);
        if (riReceiver != creator || riAmount != creatorWei) revert RoyaltyMismatch();

        uint256 sellerProceeds = salePrice - protocolWei - creatorWei;

        _safeTransfer(address(this), msg.sender, tokenId);

        if (protocolWei > 0) {
            (bool okP, ) = payable(protocolFeeRecipient).call{value: protocolWei}("");
            if (!okP) revert ProtocolTransferFailed();
        }
        if (creatorWei > 0) {
            (bool okC, ) = payable(creator).call{value: creatorWei}("");
            if (!okC) revert CreatorTransferFailed();
        }
        if (sellerProceeds > 0) {
            (bool okS, ) = payable(seller).call{value: sellerProceeds}("");
            if (!okS) revert SellerTransferFailed();
        }

        if (msg.value > salePrice) {
            uint256 refund = msg.value - salePrice;
            (bool okB, ) = payable(msg.sender).call{value: refund}("");
            if (!okB) revert RefundFailed();
        }

        auraLastSaleSeller[tokenId] = seller;

        // 新一轮成交：清空上一任买方的接引公钥与密文，使新买方须重新登记 RSA、卖方须再次投递（否则链上仍保留旧密文，前端会误判「已交付」而隐藏上传入口）。
        auraDeliveryPubKeys[tokenId] = "";
        auraEncryptedKeys[tokenId] = "";

        emit AuraSold(tokenId, seller, msg.sender, salePrice, protocolWei, creatorWei);
    }

    /**
     * @notice 预览某次成交价下的二级费用拆分（2.5% 协议 + 7.5% 创作者 = 10%）。
     */
    function getSecondaryMarketFees(uint256 tokenId, uint256 salePrice)
        external
        view
        returns (address protocolRecipient, uint256 protocolWei, address creatorAddr, uint256 creatorWei)
    {
        ownerOf(tokenId);
        AuraMetadata memory m = _aura[tokenId];
        protocolRecipient = protocolFeeRecipient;
        creatorAddr = m.creator;
        protocolWei = (salePrice * 250) / 10_000;
        creatorWei = (salePrice * 750) / 10_000;
    }

    /**
     * @notice 当前持有者公示 RSA 公钥（Base64），供卖家用信使层加密 AES-256 密钥。
     */
    function registerDeliveryKey(uint256 tokenId, string calldata publicKey) external {
        if (ownerOf(tokenId) != msg.sender) revert NotTokenOwner();
        if (bytes(publicKey).length == 0) revert EmptyPublicKey();

        auraDeliveryPubKeys[tokenId] = publicKey;
        emit DeliveryKeyRegistered(tokenId, msg.sender, publicKey);
    }

    /**
     * @notice 成交卖方交付加密后的 AES 密钥包（CID 或 Base64）。授权来自最近一次 `buyAura` 记录在案的卖方。
     * @dev 挂牌成交后 `_listings` 已清空，故卖方身份以 `auraLastSaleSeller`（与 `AuraSold` 一致）为准。
     */
    function deliverSecretKey(uint256 tokenId, string calldata encryptedKey) external {
        address saleSeller = auraLastSaleSeller[tokenId];
        if (saleSeller == address(0)) revert NoMarketplaceSale();
        if (msg.sender != saleSeller) revert NotSaleSeller();
        if (bytes(encryptedKey).length == 0) revert EmptyEncryptedKey();

        auraEncryptedKeys[tokenId] = encryptedKey;
        emit SecretKeyDelivered(tokenId, msg.sender, encryptedKey);
    }

    function getListing(uint256 tokenId) external view returns (Listing memory) {
        return _listings[tokenId];
    }

    /**
     * @notice 读取指定 token 的 Aura 元数据（需已铸造）。
     */
    function getAura(uint256 tokenId) external view returns (AuraMetadata memory) {
        _requireOwned(tokenId);
        return _aura[tokenId];
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        virtual
        override(ERC721URIStorage, ERC2981)
        returns (bool)
    {
        return interfaceId == type(IERC721Receiver).interfaceId || super.supportsInterface(interfaceId);
    }
}
