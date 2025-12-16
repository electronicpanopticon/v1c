const mlog = require('mocha-logger');
const { BN, constants, expectEvent, shouldFail } = require('openzeppelin-test-helpers');
const util = require('util');
require('chai')
  .use(require('chai-as-promised'))
  .should();

const V1C = artifacts.require('V1C');

const OFFERING_STATUS_PENDING = new BN(0);
const OFFERING_STATUS_BEGUN = new BN(1);
const OFFERING_STATUS_FINISHED= new BN(2);
const OFFERING_STATUS_PULLED = new BN(3);
const OFFERING_STATUS_CLOSED = new BN(4);

const FIRST_OFFERING_ID = 1;
const SECOND_OFFERING_ID = 2;
const THIRD_OFFERING_ID = 3;
const FORTH_OFFERING_ID = 4;
const FIFTH_OFFERING_ID = 5;

contract('V1C', function ([owner, seller, admin, thirdParty, buyer, poorBuyer, registee, registee2]) {
  const amount = 1000000;
  
  before(async function() {
    this.v1c = await V1C.new({
      from: owner
    });
    await this.v1c.registerSeller(seller, {from: owner});
    await this.v1c.registerUser(admin, true, false, {from: owner});
    await this.v1c.registerBuyer(buyer, {from: owner});
    await this.v1c.registerBuyer(thirdParty, {from: owner});
    await this.v1c.registerBuyer(poorBuyer, {from: owner});
    await this.v1c.mint(owner, amount);
    await this.v1c.mint(seller, amount);
    await this.v1c.mint(admin, amount / 2);
    await this.v1c.mint(buyer, amount / 2);
    await this.v1c.mint(thirdParty, amount / 2);
    await this.v1c.mint(poorBuyer, 100);
  });
  
  describe('constuctor', function () {
    it('should have the correct name', async function() {
      const name = await this.v1c.name();
      name.should.be.equal("VERSION 1 COIN");
    });
    
    it('should have the correct symbol', async function() {
      const name = await this.v1c.symbol();
      name.should.be.equal("V1C");
    });
  
    it('should have the correct decimals', async function() {
      const decimals = await this.v1c.decimals();
      decimals.toNumber().should.be.equal(0);
    });
    
    describe('registerUser()', function() {
      it('should error if user registering is not an admin', async function() {
        await shouldFail.reverting(this.v1c.registerUser(thirdParty, false, false, {from: seller}));
      });
      
      it('should register a user if registrar is an admin', async function() {
        await this.v1c.registerUser(registee, false, false, {from: owner});
        const isRegistered = await this.v1c.getIsRegistered(registee);
        isRegistered.should.be.true;
      });
      
      it('should emit a Registered Event when a user is registered', async function() {
        const { logs } = await this.v1c.registerUser(registee2, false, false, { from: owner });
        expectEvent.inLogs(logs, 'Registered', { user: registee2, isAdmin: false, isSeller: false });
      });
      
      it('should return correct config or admin user', async function() {
        const isSeller = await this.v1c.getIsSeller(admin);
        const isAdmin = await this.v1c.getIsAdmin(admin);
        isSeller.should.be.false;
        isAdmin.should.be.true;
      });
  
      it('should return correct config or seller user', async function() {
        const isSeller = await this.v1c.getIsSeller(seller);
        const isAdmin = await this.v1c.getIsAdmin(seller);
        isSeller.should.be.true;
        isAdmin.should.be.false;
      });
  
      describe('isAdmin', async function() {
        it('should return true for contract creator', async function() {
          const isAdmin = await this.v1c.getIsAdmin(owner);
          isAdmin.should.be.true;
        });
      });
  
      describe('isSeller', async function() {
        it('should return true for contract creator', async function() {
          const isSeller = await this.v1c.getIsSeller(owner);
          isSeller.should.be.true;
        });
      });
    });
    
    describe('getOfferingCount', function() {
      it('should return a count of 0 before any Offerings have been made', async function() {
        const offeringId =  await this.v1c.getOfferingCount();
        offeringId.should.be.bignumber.equal(new BN(0));
      });
    });
    
    describe('createOffering()', function() {
      const offeringName = 'Property 1';

      it('should error if opener is not a Seller', async function() {
        await shouldFail.reverting(this.v1c.createOffering(offeringName, {from: thirdParty}));
      });
      
      it('should emit a OfferingPending Event', async function() {
        const { logs } = await this.v1c.createOffering(offeringName, { from: seller });
        expectEvent.inLogs(logs, 'OfferingPending', { seller: seller, offeringId: new BN(FIRST_OFFERING_ID), name: offeringName });
      });
  
      it('should have incremented the offeringCount', async function() {
        const offeringId =  await this.v1c.getOfferingCount();
        offeringId.should.be.bignumber.equal(new BN(1));
      });
      
      describe('offerings', function() {
        it('should have the offering name in the Offerings mapping', async function() {
          const offeringName = await this.v1c.getOfferingName(FIRST_OFFERING_ID);
          offeringName.should.equal(offeringName);
        });
        
        it('should have an OfferingStatus of PENDING', async function() {
          const offeringStatus = await this.v1c.getOfferingStatus(FIRST_OFFERING_ID);
          offeringStatus.should.be.bignumber.equal(OFFERING_STATUS_PENDING);
        });
      });
      
      describe('beginOffering()', function() {
        it('should error if opener is not a Launcher', async function() {
          await shouldFail.reverting(this.v1c.beginOffering(FIRST_OFFERING_ID, {from: thirdParty}));
        });
        
        it('should emit an OfferingOpened event', async function() {
          const { logs } = await this.v1c.beginOffering(FIRST_OFFERING_ID, { from: seller });
          expectEvent.inLogs(logs, 'OfferingBegun', { opener: seller, offeringId: new BN(FIRST_OFFERING_ID) });
        });
        
        it('should now have an OfferingStatus of BEGUN', async function() {
          const offeringStatus = await this.v1c.getOfferingStatus(FIRST_OFFERING_ID);
          offeringStatus.should.be.bignumber.equal(OFFERING_STATUS_BEGUN);
        });
        
        describe('bid()', function() {
          it('should not be biddible if the OfferingStatus is PENDING', async function() {
            await this.v1c.createOffering('Property 2', { from: seller });
            await shouldFail.reverting(this.v1c.bid(SECOND_OFFERING_ID, 1000, { from: buyer }));
          });
          
          it('should be top bid once the Offering has begun', async function() {
            await this.v1c.beginOffering(SECOND_OFFERING_ID, { from: seller });
            await this.v1c.bid(SECOND_OFFERING_ID, 1001, { from: buyer });
            
            const topBidAmount = await this.v1c.getTopBidAmount(SECOND_OFFERING_ID);
            const topBidder = await this.v1c.getTopBidder(SECOND_OFFERING_ID);
            
            topBidAmount.should.be.bignumber.equal(new BN(1001));
            topBidder.should.be.equal(buyer);
          });
  
          it('should error if bidder does not have sufficient funds', async function() {
            await shouldFail.reverting(this.v1c.bid(SECOND_OFFERING_ID, 500, { from: poorBuyer }));
          });
          
          it('should emit a BidMade Event', async function() {
            const { logs } = await this.v1c.bid(SECOND_OFFERING_ID, 1, { from: owner });
            const topBidAmount = await this.v1c.getTopBidAmount(2);
            
            expectEvent.inLogs(logs, 'BidMade', { bidder: owner, offeringId: new BN(SECOND_OFFERING_ID) });
            topBidAmount.should.be.bignumber.equal(new BN(1001));
          });
  
          it('should set a new Top Bid if bid is higher than current top', async function() {
            await this.v1c.bid(SECOND_OFFERING_ID, 1002, { from: buyer });
            const topBidAmount = await this.v1c.getTopBidAmount(SECOND_OFFERING_ID);
            
            topBidAmount.should.be.bignumber.equal(new BN(1002));
          });
        })
      });
      
      describe('finishOffering()', function() {
        it('should error if someone other than the Seller or an Admin tries to finish an Offering', async function() {
          await this.v1c.createOffering('Pulled Property', { from: seller });
          await this.v1c.beginOffering(THIRD_OFFERING_ID, { from: seller });
          await shouldFail.reverting(this.v1c.finishOffering(THIRD_OFFERING_ID, { from: buyer }));
        });
        
        it('should set the OfferingStatus to PULLED if finished and no bids have been made', async function() {
          const { logs } = await this.v1c.finishOffering(THIRD_OFFERING_ID, { from: seller });
          const offeringStatus = await this.v1c.getOfferingStatus(THIRD_OFFERING_ID);
  
          expectEvent.inLogs(logs, 'OfferingPulled', { offeringId: new BN(THIRD_OFFERING_ID) });
          offeringStatus.should.be.bignumber.equal(OFFERING_STATUS_PULLED);
        });
        
        it('should emit an OfferingFinished Event when an Offering is properly finished', async function() {
          await this.v1c.createOffering('Finished Property', { from: seller });
          await this.v1c.beginOffering(FORTH_OFFERING_ID, { from: seller });
          await this.v1c.bid(FORTH_OFFERING_ID, 1040, { from: buyer });
          await this.v1c.bid(FORTH_OFFERING_ID, 1039, { from: thirdParty });
  
          const { logs } = await this.v1c.finishOffering(FORTH_OFFERING_ID, { from: seller });
  
          expectEvent.inLogs(logs, 'OfferingFinished', { offeringId: new BN(FORTH_OFFERING_ID) });
        });
        
        it('should set the OfferingStatus to FINISHED if finished with at least one Bid', async function() {
          const offeringStatus = await this.v1c.getOfferingStatus(FORTH_OFFERING_ID);
          offeringStatus.should.be.bignumber.equal(OFFERING_STATUS_FINISHED);
        });
        
        it('should have the correct Top Bid', async function() {
          const topBidAmount = await this.v1c.getTopBidAmount(FORTH_OFFERING_ID);
  
          topBidAmount.should.be.bignumber.equal(new BN(1040));
        });
  
        it('should have the correct Top Bidder', async function() {
          const topBidder = await this.v1c.getTopBidder(FORTH_OFFERING_ID);
  
          topBidder.should.be.equal(buyer);
        });
        
        it('should not be able to FINISH an offering if it is already finished', async function() {
          await shouldFail.reverting(this.v1c.finishOffering(FORTH_OFFERING_ID, { from: seller }));
        });
        
        describe('closeOffering()', function() {
          it('should error if someone other than the Top Bidder closes the Offering', async function() {
            await shouldFail.reverting(this.v1c.closeOffering(FORTH_OFFERING_ID, { from: owner }));
          });
          
          it('should error if Top Bidder no longer has sufficient funds', async function() {
            await this.v1c.createOffering('Cheap Property', { from: seller });
            await this.v1c.beginOffering(FIFTH_OFFERING_ID, { from: seller });
            await this.v1c.bid(FIFTH_OFFERING_ID, 50, { from: poorBuyer });
            await this.v1c.finishOffering(FIFTH_OFFERING_ID, { from: seller });
            await this.v1c.transfer(owner, 51, { from: poorBuyer });
            await shouldFail.reverting(this.v1c.closeOffering(FIFTH_OFFERING_ID, { from: poorBuyer }));
          });
          
          // TODO Fix me!?
          xit('should emit an OfferingClosed Event', async function() {
            await this.v1c.mint(poorBuyer, 51);
            const { logs } = this.v1c.closeOffering(FIFTH_OFFERING_ID, { from: poorBuyer });
  
            expectEvent.inLogs(logs, 'OfferingClosed');
          });
          
          it('should update the Offerings status to CLOSED', async function() {
            await this.v1c.mint(poorBuyer, 51);
            await this.v1c.closeOffering(FIFTH_OFFERING_ID, { from: poorBuyer })
            const offeringStatus = await this.v1c.getOfferingStatus(FIFTH_OFFERING_ID);
            offeringStatus.should.be.bignumber.equal(OFFERING_STATUS_CLOSED);
          });
  
          it('should trasfer funds from buyer to seller', async function() {
            const buyerFunds = await this.v1c.balanceOf(poorBuyer);
            const sellerFunds = await this.v1c.balanceOf(seller);
            const expectedSellerFunders = amount + 50;
            
            buyerFunds.should.be.bignumber.equal(new BN(50));
            sellerFunds.should.be.bignumber.equal(new BN(expectedSellerFunders));
          });
        });
      });
    });
  });
});

async function logBalance(name, account) {
  const funds = await this.v1c.balanceOf(owner);
  mlog.log(`funds for ${name} ${funds}`);
}
