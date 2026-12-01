const SavingsGoal = require('../models/SavingsGoal');
const GoalContribution = require('../models/GoalContribution');
const Transaction = require('../models/Transaction');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { roundMoney } = require('../utils/currency');
const { assertValidObjectId, parsePositiveAmount } = require('../utils/validators');

const enrichGoal = (goalDoc) => {
  const goal = goalDoc.toObject ? goalDoc.toObject() : goalDoc;
  const remainingAmount = Math.max(0, roundMoney(goal.targetAmount - goal.currentAmount));
  const progressPercentage =
    goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 1000) / 10)
      : 0;

  return {
    ...goal,
    remainingAmount,
    progressPercentage,
  };
};

exports.createGoal = asyncHandler(async (req, res) => {
  const { name, category, targetAmount, deadline, description } = req.body;

  if (!name || !name.trim()) {
    throw new AppError('Goal name is required.', 400);
  }

  const parsedTarget = parsePositiveAmount(targetAmount, 'Target amount');

  if (category && !SavingsGoal.GOAL_CATEGORIES.includes(category)) {
    throw new AppError('Invalid goal category.', 400);
  }

  const goal = await SavingsGoal.create({
    user: req.user._id,
    name: name.trim(),
    category: category || 'Custom',
    targetAmount: parsedTarget,
    deadline: deadline ? new Date(deadline) : null,
    description: description ? description.trim() : '',
  });

  res.status(201).json({
    success: true,
    goal: enrichGoal(goal),
  });
});

exports.getGoals = asyncHandler(async (req, res) => {
  const goals = await SavingsGoal.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({
    success: true,
    goals: goals.map(enrichGoal),
  });
});

exports.getGoalById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'goal ID');

  const goal = await SavingsGoal.findOne({ _id: req.params.id, user: req.user._id });
  if (!goal) {
    throw new AppError('Savings goal not found.', 404);
  }

  const contributions = await GoalContribution.find({
    goal: goal._id,
    user: req.user._id,
  }).sort({ createdAt: -1 });

  res.json({
    success: true,
    goal: enrichGoal(goal),
    contributions,
  });
});

exports.updateGoal = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'goal ID');

  const goal = await SavingsGoal.findOne({ _id: req.params.id, user: req.user._id });
  if (!goal) {
    throw new AppError('Savings goal not found.', 404);
  }

  const { name, category, targetAmount, deadline, description } = req.body;

  if (name !== undefined) {
    if (!name.trim()) {
      throw new AppError('Goal name cannot be empty.', 400);
    }
    goal.name = name.trim();
  }

  if (category !== undefined) {
    if (!SavingsGoal.GOAL_CATEGORIES.includes(category)) {
      throw new AppError('Invalid goal category.', 400);
    }
    goal.category = category;
  }

  if (targetAmount !== undefined) {
    goal.targetAmount = parsePositiveAmount(targetAmount, 'Target amount');
  }

  if (deadline !== undefined) {
    goal.deadline = deadline ? new Date(deadline) : null;
  }

  if (description !== undefined) {
    goal.description = description.trim();
  }

  goal.status = goal.currentAmount >= goal.targetAmount ? 'completed' : 'active';
  await goal.save();

  res.json({
    success: true,
    goal: enrichGoal(goal),
  });
});

exports.deleteGoal = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'goal ID');

  const goal = await SavingsGoal.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!goal) {
    throw new AppError('Savings goal not found.', 404);
  }

  await GoalContribution.deleteMany({ goal: goal._id });

  res.json({
    success: true,
    message: 'Savings goal deleted successfully.',
  });
});

exports.addGoalContribution = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'goal ID');

  const amount = parsePositiveAmount(req.body.amount, 'Contribution amount');
  const note = req.body.note ? req.body.note.trim() : '';

  const goal = await SavingsGoal.findOne({ _id: req.params.id, user: req.user._id });
  if (!goal) {
    throw new AppError('Savings goal not found.', 404);
  }

  const updatedAmount = roundMoney(goal.currentAmount + amount);
  goal.currentAmount = updatedAmount;
  goal.status = updatedAmount >= goal.targetAmount ? 'completed' : 'active';
  await goal.save();

  const contribution = await GoalContribution.create({
    goal: goal._id,
    user: req.user._id,
    amount,
    note: note || `Simulated deposit to ${goal.name}`,
    isSimulated: true,
  });

  await Transaction.create({
    type: 'personal_contribution',
    amount,
    status: 'completed',
    description: note || `Simulated contribution to ${goal.name}`,
    user: req.user._id,
    participants: [req.user._id],
    goal: goal._id,
    isSimulated: true,
  });

  res.status(201).json({
    success: true,
    goal: enrichGoal(goal),
    contribution,
  });
});
