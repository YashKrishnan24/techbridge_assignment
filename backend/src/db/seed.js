import bcrypt from 'bcryptjs';
import { initDatabase, pool, query } from '../config/db.js';

const DEMO_USERS = [
  { name: 'Priya Sharma', email: 'admin@ledgerly.app', password: 'Admin@123', role: 'admin' },
  { name: 'Alex Morgan', email: 'user@ledgerly.app', password: 'User@123', role: 'user' },
  { name: 'Sam Rivera', email: 'viewer@ledgerly.app', password: 'Viewer@123', role: 'read-only' },
];

const CATEGORIES = [
  // Income
  { name: 'Salary', type: 'income', color: '#059669', icon: 'briefcase' },
  { name: 'Freelance', type: 'income', color: '#10B981', icon: 'laptop' },
  { name: 'Investments', type: 'income', color: '#0D9488', icon: 'trending-up' },
  { name: 'Rental Income', type: 'income', color: '#14B8A6', icon: 'home' },
  // Expense
  { name: 'Food & Dining', type: 'expense', color: '#F59E0B', icon: 'utensils' },
  { name: 'Housing', type: 'expense', color: '#4F46E5', icon: 'home' },
  { name: 'Transport', type: 'expense', color: '#0EA5E9', icon: 'car' },
  { name: 'Entertainment', type: 'expense', color: '#EC4899', icon: 'film' },
  { name: 'Utilities', type: 'expense', color: '#8B5CF6', icon: 'zap' },
  { name: 'Healthcare', type: 'expense', color: '#E11D48', icon: 'heart' },
  { name: 'Shopping', type: 'expense', color: '#F97316', icon: 'shopping-bag' },
  { name: 'Travel', type: 'expense', color: '#06B6D4', icon: 'plane' },
];

const EXPENSE_TEMPLATES = {
  'Food & Dining': [
    ['Whole Foods Market', 48, 165],
    ['Blue Bottle Coffee', 6, 18],
    ['Sweetgreen Salad', 14, 28],
    ['Sushi Nakazawa Dinner', 42, 110],
    ['Trader Joe’s Groceries', 35, 95],
    ['Neighborhood Bakery', 9, 24],
    ['Local Thai Bistro', 24, 58],
  ],
  Housing: [
    ['Monthly Apartment Rent', 1650, 1850],
    ['Renters Insurance', 22, 30],
    ['Home Maintenance', 45, 140],
  ],
  Transport: [
    ['Uber Ride Downtown', 12, 36],
    ['Metro Transit Pass', 65, 85],
    ['Shell Fuel Station', 38, 68],
    ['City Parking Garage', 10, 26],
    ['Lyft Airport Transfer', 32, 58],
  ],
  Entertainment: [
    ['Spotify & Music Plan', 12, 18],
    ['Netflix Subscription', 16, 23],
    ['AMC Cinema Tickets', 18, 46],
    ['Concert Night Out', 55, 145],
    ['Steam Game Purchase', 19, 69],
  ],
  Utilities: [
    ['Electricity Bill', 68, 138],
    ['Fiber Internet Plan', 60, 75],
    ['Mobile Phone Bill', 45, 65],
    ['Water & Recycling', 28, 48],
  ],
  Healthcare: [
    ['CVS Pharmacy', 14, 62],
    ['Dental Checkup Copay', 35, 120],
    ['Fitness Club Membership', 45, 79],
    ['Annual Wellness Visit', 40, 95],
  ],
  Shopping: [
    ['Uniqlo Apparel', 38, 115],
    ['Amazon Home Essentials', 22, 140],
    ['Apple Store Accessories', 29, 159],
    ['Running Shoes', 85, 160],
    ['Books & Stationery', 18, 54],
  ],
  Travel: [
    ['Boutique Hotel Stay', 145, 340],
    ['Roundtrip Flight', 180, 460],
    ['Rail Weekend Pass', 55, 125],
    ['Car Rental Weekend', 88, 195],
  ],
};

// Deterministic PRNG so seed output is realistic and repeatable
let seedState = 20261221;
function rand() {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
}
function randBetween(min, max) {
  return Number((min + rand() * (max - min)).toFixed(2));
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}
function pad(n) {
  return String(n).padStart(2, '0');
}

function buildTransactionsForUser(userId, categoryMap, { monthsBack, dailyScale }) {
  const rows = [];
  const today = new Date();

  for (let m = monthsBack - 1; m >= 0; m--) {
    const ref = new Date(today.getFullYear(), today.getMonth() - m, 1);
    const year = ref.getFullYear();
    const month = ref.getMonth() + 1;
    const maxDay =
      m === 0 ? Math.max(1, today.getDate()) : new Date(year, month, 0).getDate();

    // Monthly Salary
    rows.push({
      userId,
      categoryId: categoryMap.get('Salary'),
      type: 'income',
      amount: randBetween(4900, 5400),
      description: 'Monthly Salary Deposit',
      notes: 'Direct deposit — payroll',
      date: `${year}-${pad(month)}-01`,
    });

    // Monthly Rent
    if (maxDay >= 3) {
      rows.push({
        userId,
        categoryId: categoryMap.get('Housing'),
        type: 'expense',
        amount: randBetween(1680, 1780),
        description: 'Monthly Apartment Rent',
        notes: 'Recurring lease payment',
        date: `${year}-${pad(month)}-03`,
      });
    }

    // Monthly Utilities
    if (maxDay >= 7) {
      const utilTemplates = EXPENSE_TEMPLATES.Utilities;
      const u1 = utilTemplates[0];
      rows.push({
        userId,
        categoryId: categoryMap.get('Utilities'),
        type: 'expense',
        amount: randBetween(u1[1], u1[2]),
        description: u1[0],
        notes: 'Auto-pay bill',
        date: `${year}-${pad(month)}-07`,
      });
      const u2 = utilTemplates[1];
      rows.push({
        userId,
        categoryId: categoryMap.get('Utilities'),
        type: 'expense',
        amount: randBetween(u2[1], u2[2]),
        description: u2[0],
        notes: 'Monthly fiber plan',
        date: `${year}-${pad(month)}-08`,
      });
    }

    // Freelance & Investments (occasional extra income)
    if (rand() < 0.75) {
      rows.push({
        userId,
        categoryId: categoryMap.get('Freelance'),
        type: 'income',
        amount: randBetween(450, 1650),
        description: pick(['UI Consulting Sprint', 'Freelance Design Project', 'API Integration Gig', 'Advisory Retainer']),
        notes: 'Client invoice settled',
        date: `${year}-${pad(month)}-${pad(Math.min(maxDay, Math.ceil(rand() * 24) + 1))}`,
      });
    }

    if (rand() < 0.55) {
      rows.push({
        userId,
        categoryId: categoryMap.get('Investments'),
        type: 'income',
        amount: randBetween(120, 480),
        description: pick(['ETF Quarterly Dividend', 'Index Fund Distribution', 'Treasury Yield Payout']),
        notes: 'Brokerage account',
        date: `${year}-${pad(month)}-${pad(Math.min(maxDay, Math.ceil(rand() * 25) + 1))}`,
      });
    }

    // Frequent daily expenses (creates rich charts + large list for virtual scrolling)
    const expenseCategories = ['Food & Dining', 'Transport', 'Entertainment', 'Shopping', 'Healthcare', 'Travel'];
    const weights = [0.38, 0.24, 0.14, 0.14, 0.06, 0.04];
    const txCount = Math.round(dailyScale * (maxDay / 30));

    for (let i = 0; i < txCount; i++) {
      const r = rand();
      let acc = 0;
      let catName = expenseCategories[0];
      for (let j = 0; j < weights.length; j++) {
        acc += weights[j];
        if (r <= acc) {
          catName = expenseCategories[j];
          break;
        }
      }
      const tpl = pick(EXPENSE_TEMPLATES[catName]);
      const day = Math.max(1, Math.min(maxDay, Math.ceil(rand() * maxDay)));
      rows.push({
        userId,
        categoryId: categoryMap.get(catName),
        type: 'expense',
        amount: randBetween(tpl[1], tpl[2]),
        description: tpl[0],
        notes: rand() < 0.35 ? 'Card ending 4242' : null,
        date: `${year}-${pad(month)}-${pad(day)}`,
      });
    }
  }

  return rows;
}

async function seed() {
  await initDatabase();

  // 1. Seed categories (idempotent)
  const categoryMap = new Map();
  for (const cat of CATEGORIES) {
    const res = await query(
      `INSERT INTO categories (name, type, color, icon)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (name, type) DO UPDATE SET color = EXCLUDED.color, icon = EXCLUDED.icon
       RETURNING id, name`,
      [cat.name, cat.type, cat.color, cat.icon]
    );
    categoryMap.set(res.rows[0].name, res.rows[0].id);
  }
  console.log(`[Seed] Verified ${CATEGORIES.length} categories`);

  // 2. Seed demo users (idempotent)
  const userIds = new Map();
  for (const u of DEMO_USERS) {
    const hash = await bcrypt.hash(u.password, 10);
    const res = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role, password_hash = EXCLUDED.password_hash
       RETURNING id, email`,
      [u.name, u.email, hash, u.role]
    );
    userIds.set(u.email, res.rows[0].id);
  }
  console.log(`[Seed] Verified ${DEMO_USERS.length} demo accounts`);

  // 3. Seed transactions only if user has none yet
  const configs = [
    { email: 'user@ledgerly.app', monthsBack: 18, dailyScale: 26 },   // ~520 transactions (showcases virtual scrolling!)
    { email: 'viewer@ledgerly.app', monthsBack: 12, dailyScale: 10 }, // ~160 transactions
    { email: 'admin@ledgerly.app', monthsBack: 12, dailyScale: 7 },   // ~120 transactions
  ];

  for (const cfg of configs) {
    const uid = userIds.get(cfg.email);
    const existing = await query('SELECT COUNT(*)::int AS cnt FROM transactions WHERE user_id = $1', [uid]);
    if (existing.rows[0].cnt > 0) {
      console.log(`[Seed] ${cfg.email} already has ${existing.rows[0].cnt} transactions, skipping`);
      continue;
    }

    const txRows = buildTransactionsForUser(uid, categoryMap, cfg);
    // Batch insert using parameterized UNNEST for speed & SQLi safety
    const userIdsArr = txRows.map((r) => r.userId);
    const catIdsArr = txRows.map((r) => r.categoryId);
    const typesArr = txRows.map((r) => r.type);
    const amountsArr = txRows.map((r) => r.amount);
    const descsArr = txRows.map((r) => r.description);
    const notesArr = txRows.map((r) => r.notes);
    const datesArr = txRows.map((r) => r.date);

    await query(
      `INSERT INTO transactions (user_id, category_id, type, amount, description, notes, transaction_date)
       SELECT * FROM UNNEST (
         $1::uuid[], $2::uuid[], $3::tx_type[], $4::numeric[], $5::varchar[], $6::text[], $7::date[]
       )`,
      [userIdsArr, catIdsArr, typesArr, amountsArr, descsArr, notesArr, datesArr]
    );
    console.log(`[Seed] Inserted ${txRows.length} transactions for ${cfg.email}`);
  }

  console.log('\n[Seed] Complete! Demo credentials:');
  console.log('  Admin:     admin@ledgerly.app  / Admin@123');
  console.log('  User:      user@ledgerly.app   / User@123');
  console.log('  Read-only: viewer@ledgerly.app / Viewer@123');
}

seed()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[Seed] Failed:', err);
    await pool.end();
    process.exit(1);
  });

