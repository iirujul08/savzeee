require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const SavingsGoal = require('../models/SavingsGoal');
const GoalContribution = require('../models/GoalContribution');
const TripGroup = require('../models/TripGroup');
const GroupInvitation = require('../models/GroupInvitation');
const GroupContribution = require('../models/GroupContribution');
const SpendingPermission = require('../models/SpendingPermission');
const SpendingRequest = require('../models/SpendingRequest');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');

async function seedDatabase() {
  await connectDB();

  console.log('Clearing existing Fundly collections...');
  await Promise.all([
    User.deleteMany({}),
    SavingsGoal.deleteMany({}),
    GoalContribution.deleteMany({}),
    TripGroup.deleteMany({}),
    GroupInvitation.deleteMany({}),
    GroupContribution.deleteMany({}),
    SpendingPermission.deleteMany({}),
    SpendingRequest.deleteMany({}),
    Transaction.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  const demoPasswordHash = await bcrypt.hash('demo1234', 10);

  const [aarav, priya, rohan] = await User.create([
    {
      name: 'Aarav Sharma',
      email: 'aarav@fundly.demo',
      passwordHash: demoPasswordHash,
      defaultSettlementPreference: 'proportional',
    },
    {
      name: 'Priya Nair',
      email: 'priya@fundly.demo',
      passwordHash: demoPasswordHash,
      defaultSettlementPreference: 'proportional',
    },
    {
      name: 'Rohan Verma',
      email: 'rohan@fundly.demo',
      passwordHash: demoPasswordHash,
      defaultSettlementPreference: 'proportional',
    },
  ]);

  // 1. Personal Savings Goals (simulated)
  const bikeGoal = await SavingsGoal.create({
    user: aarav._id,
    name: 'New Bike — Royal Enfield',
    category: 'Bikes',
    targetAmount: 100000,
    currentAmount: 25000,
    deadline: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
    description: 'Simulated savings goal for a weekend cruiser bike.',
    status: 'active',
  });

  const laptopGoal = await SavingsGoal.create({
    user: aarav._id,
    name: 'Workstation Laptop',
    category: 'Gadgets',
    targetAmount: 120000,
    currentAmount: 72000,
    deadline: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    description: 'Simulated tech upgrade fund.',
    status: 'active',
  });

  const emergencyGoal = await SavingsGoal.create({
    user: priya._id,
    name: 'Emergency Reserve',
    category: 'Emergency',
    targetAmount: 150000,
    currentAmount: 95000,
    description: '6-month simulated safety cushion.',
    status: 'active',
  });

  await GoalContribution.create([
    {
      goal: bikeGoal._id,
      user: aarav._id,
      amount: 15000,
      note: 'Initial simulated transfer',
      isSimulated: true,
    },
    {
      goal: bikeGoal._id,
      user: aarav._id,
      amount: 10000,
      note: 'Monthly simulated deposit',
      isSimulated: true,
    },
    {
      goal: laptopGoal._id,
      user: aarav._id,
      amount: 72000,
      note: 'Simulated bonus allocation',
      isSimulated: true,
    },
    {
      goal: emergencyGoal._id,
      user: priya._id,
      amount: 95000,
      note: 'Simulated emergency reserve deposit',
      isSimulated: true,
    },
  ]);

  // 2. Trip Groups (simulated wallets)
  // Group 1: Goa Trip — Aarav ₹5,000, Priya ₹3,000, Rohan ₹4,000 (Total ₹12,000)
  // Plus one completed/approved spending of ₹1,800 (₹600 each) leaving ₹10,200
  const goaTrip = await TripGroup.create({
    name: 'Goa Beach Escape',
    destination: 'North Goa, India',
    startDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000),
    targetBudget: 20000,
    description: 'Simulated collaborative group wallet for stay, scooters, and dining.',
    creator: aarav._id,
    status: 'Active',
    totalContributed: 12000,
    totalSpent: 1800,
    currentBalance: 10200,
    members: [
      {
        user: aarav._id,
        role: 'admin',
        totalContributed: 5000,
        totalSpent: 600,
        remainingBalance: 4400,
      },
      {
        user: priya._id,
        role: 'member',
        totalContributed: 3000,
        totalSpent: 600,
        remainingBalance: 2400,
      },
      {
        user: rohan._id,
        role: 'member',
        totalContributed: 4000,
        totalSpent: 600,
        remainingBalance: 3400,
      },
    ],
  });

  // Group 2: Coorg Coffee Trail (Planning)
  const coorgTrip = await TripGroup.create({
    name: 'Coorg Coffee Trail',
    destination: 'Madikeri, Coorg',
    startDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 48 * 24 * 60 * 60 * 1000),
    targetBudget: 15000,
    description: 'Simulated weekend estate stay & cab fund.',
    creator: priya._id,
    status: 'Planning',
    totalContributed: 9000,
    totalSpent: 0,
    currentBalance: 9000,
    members: [
      {
        user: priya._id,
        role: 'admin',
        totalContributed: 4500,
        totalSpent: 0,
        remainingBalance: 4500,
      },
      {
        user: aarav._id,
        role: 'member',
        totalContributed: 4500,
        totalSpent: 0,
        remainingBalance: 4500,
      },
    ],
  });

  // Pending invitation for Rohan to join Coorg trip
  await GroupInvitation.create({
    group: coorgTrip._id,
    inviter: priya._id,
    inviteeEmail: rohan.email,
    inviteeUser: rohan._id,
    status: 'pending',
  });

  await GroupContribution.create([
    { group: goaTrip._id, user: aarav._id, amount: 5000, note: 'Initial simulated share', isSimulated: true },
    { group: goaTrip._id, user: priya._id, amount: 3000, note: 'Initial simulated share', isSimulated: true },
    { group: goaTrip._id, user: rohan._id, amount: 4000, note: 'Initial simulated share', isSimulated: true },
    { group: coorgTrip._id, user: priya._id, amount: 4500, note: 'Homestay advance pool', isSimulated: true },
    { group: coorgTrip._id, user: aarav._id, amount: 4500, note: 'Homestay advance pool', isSimulated: true },
  ]);

  // 3. Spending Permissions
  const priyaAllowsAarav = await SpendingPermission.create({
    group: goaTrip._id,
    owner: priya._id,
    grantee: aarav._id,
    mode: 'LIMITED_TRANSACTIONS',
    maxTransactions: 5,
    usedTransactions: 1,
    isActive: true,
  });

  await SpendingPermission.create({
    group: goaTrip._id,
    owner: rohan._id,
    grantee: aarav._id,
    mode: 'ASK_EVERY_TIME',
    isActive: true,
  });

  await SpendingPermission.create({
    group: coorgTrip._id,
    owner: aarav._id,
    grantee: priya._id,
    mode: 'AMOUNT_LIMITED',
    maxAmountPerTx: 1000,
    isActive: true,
  });

  // 4. One Approved & One Pending Spending Request in Goa Trip
  const approvedReq = await SpendingRequest.create({
    group: goaTrip._id,
    requester: aarav._id,
    amount: 1800,
    purpose: 'Scooter Rentals (3 bikes)',
    category: 'Transport',
    status: 'approved',
    isAutoApproved: false,
    executedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    allocations: [
      {
        owner: aarav._id,
        amount: 600,
        status: 'auto_approved',
        authorizationMode: 'OWN_FUNDS',
        decidedAt: new Date(),
      },
      {
        owner: priya._id,
        amount: 600,
        status: 'auto_approved',
        authorizationMode: 'LIMITED_TRANSACTIONS',
        permissionId: priyaAllowsAarav._id,
        decidedAt: new Date(),
      },
      {
        owner: rohan._id,
        amount: 600,
        status: 'approved',
        authorizationMode: 'ASK_EVERY_TIME',
        decidedAt: new Date(),
        decisionNote: 'Approved for scooter deposit',
      },
    ],
  });

  // Pending request where Aarav requests ₹6,000 for Resort Booking:
  // uses ₹4,400 of Aarav's own funds + ₹662.07 Priya (auto-approved via LIMITED_TRANSACTIONS) + ₹937.93 Rohan (pending approval)
  const pendingReq = await SpendingRequest.create({
    group: goaTrip._id,
    requester: aarav._id,
    amount: 6000,
    purpose: 'Beachfront Resort Check-in',
    category: 'Accommodation',
    status: 'pending',
    isAutoApproved: false,
    allocations: [
      {
        owner: aarav._id,
        amount: 4400,
        status: 'auto_approved',
        authorizationMode: 'OWN_FUNDS',
        decidedAt: new Date(),
      },
      {
        owner: priya._id,
        amount: 662.07,
        status: 'auto_approved',
        authorizationMode: 'LIMITED_TRANSACTIONS',
        permissionId: priyaAllowsAarav._id,
        decidedAt: new Date(),
        decisionNote: 'Auto-authorized via LIMITED_TRANSACTIONS',
      },
      {
        owner: rohan._id,
        amount: 937.93,
        status: 'pending',
        authorizationMode: 'ASK_EVERY_TIME',
      },
    ],
  });

  // 5. Transactions
  await Transaction.create([
    {
      type: 'personal_contribution',
      amount: 15000,
      status: 'completed',
      description: 'Initial simulated deposit to New Bike — Royal Enfield',
      user: aarav._id,
      participants: [aarav._id],
      goal: bikeGoal._id,
      isSimulated: true,
    },
    {
      type: 'personal_contribution',
      amount: 10000,
      status: 'completed',
      description: 'Monthly simulated deposit to New Bike — Royal Enfield',
      user: aarav._id,
      participants: [aarav._id],
      goal: bikeGoal._id,
      isSimulated: true,
    },
    {
      type: 'group_contribution',
      amount: 5000,
      status: 'completed',
      description: 'Simulated contribution to Goa Beach Escape',
      user: aarav._id,
      participants: [aarav._id],
      group: goaTrip._id,
      isSimulated: true,
    },
    {
      type: 'group_contribution',
      amount: 3000,
      status: 'completed',
      description: 'Simulated contribution to Goa Beach Escape',
      user: priya._id,
      participants: [priya._id],
      group: goaTrip._id,
      isSimulated: true,
    },
    {
      type: 'group_contribution',
      amount: 4000,
      status: 'completed',
      description: 'Simulated contribution to Goa Beach Escape',
      user: rohan._id,
      participants: [rohan._id],
      group: goaTrip._id,
      isSimulated: true,
    },
    {
      type: 'group_spending',
      amount: 1800,
      status: 'completed',
      description: 'Scooter Rentals (3 bikes) (Goa Beach Escape)',
      user: aarav._id,
      participants: [aarav._id, priya._id, rohan._id],
      group: goaTrip._id,
      spendingRequest: approvedReq._id,
      isSimulated: true,
    },
    {
      type: 'group_spending',
      amount: 6000,
      status: 'pending',
      description: 'Beachfront Resort Check-in (Goa Beach Escape)',
      user: aarav._id,
      participants: [aarav._id, priya._id, rohan._id],
      group: goaTrip._id,
      spendingRequest: pendingReq._id,
      isSimulated: true,
    },
  ]);

  // 6. Notifications
  await Notification.create([
    {
      user: rohan._id,
      type: 'spending_approval_needed',
      title: 'Approval Required for Group Spending',
      message: 'Aarav Sharma requested ₹6,000 for "Beachfront Resort Check-in" in Goa Beach Escape (uses ₹937.93 of your contribution).',
      link: '/spending-requests',
      relatedGroup: goaTrip._id,
    },
    {
      user: rohan._id,
      type: 'group_invitation',
      title: 'New Trip Group Invitation',
      message: 'Priya Nair invited you to join "Coorg Coffee Trail" (Madikeri, Coorg).',
      link: '/groups',
      relatedGroup: coorgTrip._id,
    },
    {
      user: aarav._id,
      type: 'permission_updated',
      title: 'Spending Permission Active',
      message: 'Priya Nair authorized up to 5 transactions in Goa Beach Escape.',
      link: `/groups/${goaTrip._id}`,
      relatedGroup: goaTrip._id,
    },
  ]);

  console.log('Seed completed successfully!');
  console.log('Demo accounts (simulated prototype data):');
  console.log('  - aarav@fundly.demo / demo1234');
  console.log('  - priya@fundly.demo / demo1234');
  console.log('  - rohan@fundly.demo / demo1234');

  await mongoose.disconnect();
}

seedDatabase().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
