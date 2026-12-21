import bcrypt from 'bcryptjs';
import { initDatabase, pool, query } from '../config/db.js';

const DEMO_USERS = [
  { name: 'Priya Sharma', email: 'admin@ledgerly.app', password: 'Admin@123', role: 'admin' },
  { name: 'Rohan Deshmukh', email: 'user@ledgerly.app', password: 'User@123', role: 'user' },
  { name: 'Ananya Nair', email: 'viewer@ledgerly.app', password: 'Viewer@123', role: 'read-only' },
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

// Realistic Indian expenses in INR (₹)
const EXPENSE_TEMPLATES = {
  'Food & Dining': [
    ['Swiggy Dinner Order', 240, 680],
    ['Zomato Lunch Order', 180, 520],
    ['DMart Monthly Groceries', 1800, 4200],
    ['Zepto Express Groceries', 260, 890],
    ['BigBasket Fresh Produce', 650, 1950],
    ['Third Wave Coffee', 210, 480],
    ['Darshini Breakfast & Filter Coffee', 90, 220],
    ['Haldiram’s Family Meal', 540, 1450],
    ['Blinkit Snacks & Milk', 180, 620],
    ['Local Vegetable Mandi', 250, 680],
  ],
  Housing: [
    ['2BHK Apartment Rent', 22000, 26000],
    ['Society Maintenance Charges', 2500, 3800],
    ['Home Repairs & Plumbing', 450, 1800],
  ],
  Transport: [
    ['Uber Auto / Cab Ride', 110, 460],
    ['Ola Airport Cab', 650, 1150],
    ['Metro Card Recharge', 300, 600],
    ['IndianOil Petrol Refill', 1200, 2800],
    ['Rapido Bike Taxi', 45, 140],
    ['FASTag Highway Toll', 120, 480],
  ],
  Entertainment: [
    ['Netflix Standard Plan', 499, 649],
    ['Hotstar & Prime Video Bundle', 299, 499],
    ['BookMyShow — PVR Movie Tickets', 420, 1150],
    ['Spotify Premium Family', 179, 199],
    ['Weekend Cricket Turf Booking', 600, 1400],
    ['Live Comedy Show Tickets', 799, 1999],
  ],
  Utilities: [
    ['Electricity Bill (BESCOM / Tata Power)', 1150, 3200],
    ['Airtel Xstream Fiber Broadband', 799, 1179],
    ['Jio Prepaid Mobile Recharge', 299, 719],
    ['Indane LPG Cylinder Refill', 850, 960],
    ['Water Supply & Waste Charges', 350, 650],
  ],
  Healthcare: [
    ['Apollo Pharmacy Medicines', 280, 1450],
    ['1mg Lab Blood Test', 699, 1899],
    ['Cult.fit Gym Membership', 1200, 1800],
    ['Dental Consultation Fee', 500, 1500],
    ['General Physician Clinic Visit', 400, 800],
  ],
  Shopping: [
    ['Amazon.in Home Essentials', 499, 3499],
    ['Myntra Apparel Order', 899, 3299],
    ['Flipkart Electronics Accessories', 599, 2899],
    ['Zudio / Westside Clothing', 799, 2499],
    ['Decathlon Sports Gear', 650, 2900],
    ['Crossword Books & Stationery', 320, 980],
  ],
  Travel: [
    ['IndiGo Domestic Flight', 3800, 8900],
    ['IRCTC Train Ticket (AC 3-Tier)', 950, 2650],
    ['MakeMyTrip Weekend Hotel', 3200, 7400],
    ['KSRTC / RedBus Volvo Ticket', 750, 1650],
  ],
};

const PAYMENT_NOTES = [
  'Paid via UPI — HDFC Bank',
  'Paid via GPay — ICICI Bank',
  'PhonePe UPI transfer',
  'HDFC Regalia Credit Card',
  'SBI Debit Card',
  'Auto-debit mandate',
];

// Deterministic PRNG for repeatable realistic datasets
let seedState = 20261222;
function rand() {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
}
function randAmount(min, max) {
  // Round to nearest ₹5 or ₹10 for natural-looking Indian amounts
  const raw = min + rand() * (max - min);
  return raw >= 1000 ? Math.round(raw / 10) * 10 : Math.round(raw / 5) * 5;
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}
function pad(n) {
  return String(n).padStart(2, '0');
}

function buildTransactionsForUser(userId, categoryMap, { monthsBack, dailyScale, salaryRange, rentRange }) {
  const rows = [];
  const today = new Date();

  for (let m = monthsBack - 1; m >= 0; m--) {
    const ref = new Date(today.getFullYear(), today.getMonth() - m, 1);
    const year = ref.getFullYear();
    const month = ref.getMonth() + 1;
    const maxDay = m === 0 ? Math.max(1, today.getDate()) : new Date(year, month, 0).getDate();

    // Monthly Salary (NEFT credit)
    rows.push({
      userId,
      categoryId: categoryMap.get('Salary'),
      type: 'income',
      amount: randAmount(salaryRange[0], salaryRange[1]),
      description: 'Monthly Salary Credit',
      notes: 'NEFT payroll credit — HDFC Salary A/C',
      date: `${year}-${pad(month)}-01`,
    });

    // Monthly House Rent
    if (maxDay >= 4) {
      rows.push({
        userId,
        categoryId: categoryMap.get('Housing'),
        type: 'expense',
        amount: randAmount(rentRange[0], rentRange[1]),
        description: '2BHK Apartment Rent',
        notes: 'UPI AutoPay / Owner transfer',
        date: `${year}-${pad(month)}-04`,
      });
    }

    // Society Maintenance
    if (maxDay >= 6) {
      rows.push({
        userId,
        categoryId: categoryMap.get('Housing'),
        type: 'expense',
        amount: randAmount(2800, 3500),
        description: 'Society Maintenance Charges',
        notes: 'MyGate / RWA monthly bill',
        date: `${year}-${pad(month)}-06`,
      });
    }

    // Monthly Utilities (Electricity + Fiber + Mobile)
    if (maxDay >= 9) {
      rows.push({
        userId,
        categoryId: categoryMap.get('Utilities'),
        type: 'expense',
        amount: randAmount(1250, 2950),
        description: 'Electricity Bill (BESCOM / Tata Power)',
        notes: 'BBPS bill payment via GPay',
        date: `${year}-${pad(month)}-08`,
      });
      rows.push({
        userId,
        categoryId: categoryMap.get('Utilities'),
        type: 'expense',
        amount: 999,
        description: 'Airtel Xstream Fiber Broadband',
        notes: 'Auto-debit mandate (200 Mbps plan)',
        date: `${year}-${pad(month)}-09`,
      });
    }

    // Occasional Freelance / Consulting Income
    if (rand() < 0.7) {
      rows.push({
        userId,
        categoryId: categoryMap.get('Freelance'),
        type: 'income',
        amount: randAmount(8500, 28000),
        description: pick([
          'Freelance Web Development',
          'UI/UX Consulting Project',
          'API Integration Retainer',
          'Technical Workshop Fee',
        ]),
        notes: 'IMPS invoice settlement',
        date: `${year}-${pad(month)}-${pad(Math.min(maxDay, Math.ceil(rand() * 24) + 1))}`,
      });
    }

    // Investments (SIP dividend / FD interest)
    if (rand() < 0.55) {
      rows.push({
        userId,
        categoryId: categoryMap.get('Investments'),
        type: 'income',
        amount: randAmount(1800, 7500),
        description: pick([
          'Nifty 50 Index Dividend',
          'Mutual Fund IDCW Payout',
          'HDFC Fixed Deposit Interest',
          'SGB Semi-Annual Interest',
        ]),
        notes: 'Credited to linked savings account',
        date: `${year}-${pad(month)}-${pad(Math.min(maxDay, Math.ceil(rand() * 25) + 1))}`,
      });
    }

    // Everyday Indian expenses
    const expenseCategories = ['Food & Dining', 'Transport', 'Entertainment', 'Shopping', 'Healthcare', 'Travel'];
    const weights = [0.40, 0.24, 0.12, 0.13, 0.06, 0.05];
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
        amount: randAmount(tpl[1], tpl[2]),
        description: tpl[0],
        notes: rand() < 0.45 ? pick(PAYMENT_NOTES) : null,
        date: `${year}-${pad(month)}-${pad(day)}`,
      });
    }
  }

  return rows;
}

async function seed() {
  const shouldReset = process.argv.includes('--reset');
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
  console.log(`[Seed] Verified ${DEMO_USERS.length} Indian demo accounts`);

  if (shouldReset) {
    await query('TRUNCATE TABLE transactions');
    console.log('[Seed] Cleared existing transactions (--reset)');
  }

  // 3. Seed realistic INR transactions
  const configs = [
    {
      email: 'user@ledgerly.app',
      monthsBack: 18,
      dailyScale: 26,
      salaryRange: [82000, 92000],
      rentRange: [22000, 25000],
    },
    {
      email: 'viewer@ledgerly.app',
      monthsBack: 12,
      dailyScale: 10,
      salaryRange: [54000, 62000],
      rentRange: [15000, 17500],
    },
    {
      email: 'admin@ledgerly.app',
      monthsBack: 12,
      dailyScale: 7,
      salaryRange: [125000, 145000],
      rentRange: [32000, 38000],
    },
  ];

  for (const cfg of configs) {
    const uid = userIds.get(cfg.email);
    const existing = await query('SELECT COUNT(*)::int AS cnt FROM transactions WHERE user_id = $1', [uid]);
    if (existing.rows[0].cnt > 0) {
      console.log(`[Seed] ${cfg.email} already has ${existing.rows[0].cnt} transactions, skipping`);
      continue;
    }

    const txRows = buildTransactionsForUser(uid, categoryMap, cfg);
    await query(
      `INSERT INTO transactions (user_id, category_id, type, amount, description, notes, transaction_date)
       SELECT * FROM UNNEST (
         $1::uuid[], $2::uuid[], $3::tx_type[], $4::numeric[], $5::varchar[], $6::text[], $7::date[]
       )`,
      [
        txRows.map((r) => r.userId),
        txRows.map((r) => r.categoryId),
        txRows.map((r) => r.type),
        txRows.map((r) => r.amount),
        txRows.map((r) => r.description),
        txRows.map((r) => r.notes),
        txRows.map((r) => r.date),
      ]
    );
    console.log(`[Seed] Inserted ${txRows.length} Indian INR transactions for ${cfg.email}`);
  }

  console.log('\n[Seed] Complete! Demo credentials (INR ₹):');
  console.log('  Admin:     admin@ledgerly.app  / Admin@123   (Priya Sharma)');
  console.log('  User:      user@ledgerly.app   / User@123    (Rohan Deshmukh)');
  console.log('  Read-only: viewer@ledgerly.app / Viewer@123  (Ananya Nair)');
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
