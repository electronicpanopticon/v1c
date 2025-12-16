pragma solidity 0.5.2;

import "openzeppelin-solidity/contracts/token/ERC20/ERC20Burnable.sol";
import "openzeppelin-solidity/contracts/token/ERC20/ERC20Mintable.sol";

/**
 * TODO: SECOND_BIDDER Flow if top bidder doesn't have cash.
 */
contract V1C is ERC20Burnable, ERC20Mintable {
    string public constant name = "VERSION 1 COIN";
    string public constant symbol = "V1C";
    uint public constant decimals = 0;
    uint private _offeringCount;

    mapping (address => User) users;
    mapping (uint => Offering) offerings;

    enum OfferingStatus { PENDING, BEGUN, FINISHED, PULLED, CLOSED }

    struct User {
        bool isRegistered;
        bool isAdmin;
        bool isSeller;
    }

    struct Bid {
        uint offeringId;
        address bidder;
        uint amount;
    }

    struct Offering {
        address seller;
        string name;
        bool isCommercial;
        OfferingStatus status;
        Bid[] bids;
        uint topBid;
        address topBidder;
    }

    event Registered(address user, bool isAdmin, bool isSeller);
    event OfferingPending(address seller, uint offeringId, string name);
    event OfferingBegun(address opener, uint offeringId, uint timestamp);
    event OfferingFinished(address seller, uint offeringId, address buyer, uint price);
    event OfferingPulled(uint offeringId, string reason);
    event OfferingClosed(uint offeringId, address buyer);
    event BidMade(address bidder, uint offeringId);

    constructor() public {
        users[msg.sender] = User({ isRegistered: true, isAdmin: true, isSeller: true });
    }

    //\\//\\//\\//\\//\\//\\//\\//\\
    // MODIFIERS

    modifier isAdmin() {
        require(users[msg.sender].isAdmin == true, "Must be an admin.");
        _;
    }

    modifier isRegistered() {
        require(getIsRegistered(msg.sender) == true, "Must be registered.");
        _;
    }

    modifier isSeller() {
        require(users[msg.sender].isSeller == true, "Must be a seller.");
        _;
    }

    modifier isOfferingSeller(uint _offeringId, address party) {
        require(getOfferingSeller(_offeringId) == party, "Must be the Offerings seller");
        _;
    }

    modifier hasBegun(uint _offeringId) {
        require(getOfferingStatus(_offeringId) == OfferingStatus.BEGUN, "Offering has not begun.");
        _;
    }

    modifier hasFunds(uint _amount) {
        require (balanceOf(msg.sender) >= _amount, "Bidder does not have sufficient funds.");
        _;
    }

    modifier isFinishable(uint _offeringId) {
        require(
            (getOfferingStatus(_offeringId) != OfferingStatus.FINISHED) &&
            (getOfferingStatus(_offeringId) != OfferingStatus.CLOSED)
        );
        _;
    }

    modifier isTopBidder(uint _offeringId) {
        require(getTopBidder(_offeringId) == msg.sender);
        _;
    }

    //\\//\\//\\//\\//\\//\\//\\//\\
    // FUNCTIONS

    function registerUser(address user, bool _isAdmin, bool _isSeller) public isAdmin() {
        require(getIsRegistered(user) == false, "User already registered.");
        emit Registered(user, _isAdmin, _isSeller);
        users[user] = User({ isRegistered: true, isAdmin: _isAdmin, isSeller: _isSeller});
    }

    function registerBuyer(address user) public isAdmin() {
        registerUser(user, false, false);
    }

    function registerSeller(address user) public isAdmin() {
        registerUser(user, false, true);
    }

    function createOffering(string memory _name) public isSeller() {
        require(bytes(_name).length > 0, "Offering must have a name");
        _offeringCount++;
        Offering storage e = offerings[_offeringCount];
        e.seller = msg.sender;
        e.name = _name;
        e.status = OfferingStatus.PENDING;
        e.isCommercial = true;

        emit OfferingPending(msg.sender, _offeringCount, _name);
    }

    function beginOffering(uint _offeringId) public isSeller() {
        Offering storage e = offerings[_offeringId];
        e.status = OfferingStatus.BEGUN;

        emit OfferingBegun(msg.sender, _offeringId, now);
    }

    function bid(uint _offeringId, uint _amount) public isRegistered() hasBegun(_offeringId) hasFunds(_amount) {
        Bid memory _bid = Bid({offeringId: _offeringId, bidder: msg.sender, amount: _amount});
        offerings[_offeringId].bids.push(_bid);
        if (offerings[_offeringId].topBid < _amount) {
            Offering storage e = offerings[_offeringId];
            e.topBid = _amount;
            e.topBidder = msg.sender;
        }
        emit BidMade(msg.sender, _offeringId);
    }

    function finishOffering(uint _offeringId) public isOfferingSeller(_offeringId, msg.sender) isFinishable(_offeringId) {
        Offering storage e = offerings[_offeringId];
        if ( offerings[_offeringId].bids.length < 1 ) {
            e.status = OfferingStatus.PULLED;
            emit OfferingPulled(_offeringId, "Closed with no bids.");
        } else {
            e.status = OfferingStatus.FINISHED;
            emit OfferingFinished(msg.sender, _offeringId, getTopBidder(_offeringId), getTopBidAmount(_offeringId));
        }
    }

    function closeOffering(uint _offeringId) public isTopBidder(_offeringId) {
        require(balanceOf(msg.sender) >= getTopBidAmount(_offeringId), "Top Bidder does not have sufficient funds.");

        transfer(getOfferingSeller(_offeringId), getTopBidAmount(_offeringId));

        Offering storage e = offerings[_offeringId];
        e.status = OfferingStatus.CLOSED;
        emit OfferingClosed(_offeringId, msg.sender);
    }

    //\\//\\//\\//\\//\\//\\//\\//\\
    // VIEWS
    function getOfferingCount() public view returns (uint) {
        return _offeringCount;
    }

    function getIsAdmin(address _address) public view returns (bool) {
        return users[_address].isAdmin;
    }

    function getIsSeller(address _address) public view returns (bool) {
        return users[_address].isSeller;
    }

    function getIsRegistered(address _address) public view returns (bool) {
        return users[_address].isRegistered;
    }

    function getOfferingName(uint _offeringId) public view returns (string memory) {
        return offerings[_offeringId].name;
    }

    function getOfferingStatus(uint _offeringId) public view returns (OfferingStatus) {
        return offerings[_offeringId].status;
    }

    function getOfferingSeller(uint _offeringId) public view returns (address) {
        return offerings[_offeringId].seller;
    }

    function getTopBidAmount(uint _offeringId) public view returns (uint) {
        return offerings[_offeringId].topBid;
    }

    function getTopBidder(uint _offeringId) public view returns (address) {
        return offerings[_offeringId].topBidder;
    }
}
