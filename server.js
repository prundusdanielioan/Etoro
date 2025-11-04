import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import * as XLSX from 'xlsx';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Initialize SQLite database
let db;

async function initDatabase() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database('./etoro.db', (err) => {
      if (err) {
        reject(err);
        return;
      }
      
      db.serialize(() => {
        // Check if table exists and what constraints it has
        db.get(`SELECT name FROM sqlite_master WHERE type='table' AND name='entries'`, (err, table) => {
          if (err) {
            console.error('Error checking table:', err);
            return;
          }

          if (!table) {
            // Create new table with correct structure
            db.run(`
              CREATE TABLE entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                day INTEGER NOT NULL DEFAULT 1,
                month INTEGER NOT NULL,
                year INTEGER NOT NULL,
                suma_inceput REAL NOT NULL,
                suma_sfarsit REAL NOT NULL,
                profit REAL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(day, month, year)
              )
            `, (err) => {
              if (err) {
                console.error('Error creating table:', err);
              } else {
                console.log('Created entries table with correct UNIQUE constraint');
              }
              continueInit();
            });
          } else {
            // Table exists - check and fix constraints if needed
            db.all(`PRAGMA table_info(entries)`, (err, columns) => {
              if (err) {
                console.error('Error checking columns:', err);
                continueInit();
                return;
              }

              const hasDayColumn = columns.some(col => col.name === 'day');
              
              // Check if UNIQUE constraint needs to be fixed
              db.all(`SELECT sql FROM sqlite_master WHERE type='table' AND name='entries'`, (err, results) => {
                if (results && results[0] && results[0].sql) {
                  const sql = results[0].sql;
                  const hasWrongUnique = sql.includes('UNIQUE(month, year)') || sql.includes('UNIQUE(year, month)');
                  const hasCorrectUnique = sql.includes('UNIQUE(day, month, year)') || sql.includes('UNIQUE(year, month, day)');
                  
                  if (hasWrongUnique && !hasCorrectUnique) {
                    console.log('Table has incorrect UNIQUE constraint. Please run migration manually.');
                    console.log('Current constraint allows only one entry per month/year instead of per day/month/year');
                  }
                }

                if (!hasDayColumn) {
                  db.run(`ALTER TABLE entries ADD COLUMN day INTEGER DEFAULT 1`, (err) => {
                    if (err && !err.message.includes('duplicate column') && !err.message.includes('already exists')) {
                      console.log('Migration note:', err.message);
                    } else if (!err) {
                      console.log('Added day column to existing database');
                    }
                    continueInit();
                  });
                } else {
                  continueInit();
                }
              });
            });
          }
        });

        const continueInit = () => {

        // Import existing Excel data if exists
        const excelPath = path.join(__dirname, 'Etoro.xlsx');
        if (fs.existsSync(excelPath)) {
          try {
            const workbook = XLSX.readFile(excelPath);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const data = XLSX.utils.sheet_to_json(worksheet);
            
            for (const row of data) {
              // Try to detect day, month and year from row data
              let day = 1, month, year, suma_inceput, suma_sfarsit;
              
              // Check common column names
              const keys = Object.keys(row);
              for (const key of keys) {
                const lowerKey = key.toLowerCase();
                if (lowerKey.includes('zi') || lowerKey.includes('day')) {
                  day = parseInt(row[key]) || 1;
                }
                if (lowerKey.includes('luna') || lowerKey.includes('month')) {
                  month = parseInt(row[key]) || new Date().getMonth() + 1;
                }
                if (lowerKey.includes('an') || lowerKey.includes('year')) {
                  year = parseInt(row[key]) || new Date().getFullYear();
                }
                if (lowerKey.includes('inceput') || lowerKey.includes('start')) {
                  suma_inceput = parseFloat(row[key]) || 0;
                }
                if (lowerKey.includes('sfarsit') || lowerKey.includes('end')) {
                  suma_sfarsit = parseFloat(row[key]) || 0;
                }
              }
              
              if (month && year && suma_inceput !== undefined && suma_sfarsit !== undefined) {
                const profit = suma_sfarsit - suma_inceput;
                db.run(
                  `INSERT OR IGNORE INTO entries (day, month, year, suma_inceput, suma_sfarsit, profit)
                   VALUES (?, ?, ?, ?, ?, ?)`,
                  [day, month, year, suma_inceput, suma_sfarsit, profit]
                );
              }
            }
            console.log('Excel data imported successfully');
          } catch (error) {
            console.log('Could not import Excel data:', error.message);
          }
        }
        
        console.log('Database initialized');
        resolve();
        };
      });
    });
  });
}

function dbAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

// API Routes

// Get all entries with optional filter
app.get('/api/entries', async (req, res) => {
  try {
    const { filter, startYear, startMonth, startDay, endYear, endMonth, endDay } = req.query;
    
    let whereClause = '';
    let params = [];
    
    if (filter === 'current_month') {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      whereClause = 'WHERE year = ? AND month = ?';
      params = [currentYear, currentMonth];
    } else if (filter === 'last_month') {
      const now = new Date();
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastYear = lastMonth.getFullYear();
      const lastMonthNum = lastMonth.getMonth() + 1;
      whereClause = 'WHERE year = ? AND month = ?';
      params = [lastYear, lastMonthNum];
    } else if (filter === 'custom' && startYear && startMonth && endYear && endMonth) {
      // Custom date range filter
      whereClause = `WHERE (year > ? OR (year = ? AND month > ?) OR (year = ? AND month = ? AND COALESCE(day, 1) >= ?))
                     AND (year < ? OR (year = ? AND month < ?) OR (year = ? AND month = ? AND COALESCE(day, 1) <= ?))`;
      params = [
        parseInt(startYear), parseInt(startYear), parseInt(startMonth),
        parseInt(startYear), parseInt(startMonth), parseInt(startDay || 1),
        parseInt(endYear), parseInt(endYear), parseInt(endMonth),
        parseInt(endYear), parseInt(endMonth), parseInt(endDay || 31)
      ];
    }
    
    const entries = await dbAll(
      `SELECT 
        id,
        COALESCE(day, 1) as day,
        month,
        year,
        suma_inceput,
        suma_sfarsit,
        profit,
        created_at
       FROM entries 
       ${whereClause}
       ORDER BY year DESC, month DESC, COALESCE(day, 1) DESC`,
      params
    );
    console.log(`Returning ${entries.length} entries with filter: ${filter || 'all'}`);
    res.json(entries);
  } catch (error) {
    console.error('Error fetching entries:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get entry by day, month and year
app.get('/api/entries/:year/:month/:day', async (req, res) => {
  try {
    const { year, month, day } = req.params;
    const entry = await dbGet(
      `SELECT * FROM entries WHERE year = ? AND month = ? AND day = ?`,
      [year, month, day]
    );
    if (entry) {
      res.json(entry);
    } else {
      res.status(404).json({ error: 'Entry not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add or update entry
app.post('/api/entries', async (req, res) => {
  try {
    const { day, month, year, suma_inceput, suma_sfarsit } = req.body;
    
    console.log('Received entry data:', { day, month, year, suma_inceput, suma_sfarsit });
    
    if (!day || !month || !year || suma_inceput === undefined || suma_sfarsit === undefined) {
      console.log('Validation failed - missing fields');
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const profit = suma_sfarsit - suma_inceput;
    console.log('Calculated profit:', profit);

    const result = await dbRun(
      `INSERT INTO entries (day, month, year, suma_inceput, suma_sfarsit, profit)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(day, month, year) DO UPDATE SET
         suma_inceput = excluded.suma_inceput,
         suma_sfarsit = excluded.suma_sfarsit,
         profit = excluded.profit`,
      [day, month, year, suma_inceput, suma_sfarsit, profit]
    );

    console.log('Insert result:', result);

    const entry = await dbGet(
      `SELECT 
        id,
        COALESCE(day, 1) as day,
        month,
        year,
        suma_inceput,
        suma_sfarsit,
        profit,
        created_at
       FROM entries WHERE year = ? AND month = ? AND day = ?`,
      [year, month, day]
    );

    if (!entry) {
      console.log('Entry not found after insert');
      return res.status(500).json({ error: 'Entry was not created properly' });
    }

    console.log('Returning entry:', entry);
    res.json(entry);
  } catch (error) {
    console.error('Error adding entry:', error);
    res.status(500).json({ error: error.message });
  }
});

// Delete entry
app.delete('/api/entries/:year/:month/:day', async (req, res) => {
  try {
    const { year, month, day } = req.params;
    await dbRun(
      `DELETE FROM entries WHERE year = ? AND month = ? AND day = ?`,
      [year, month, day]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get monthly profit summary
app.get('/api/profit/monthly', async (req, res) => {
  try {
    const entries = await dbAll(
      `SELECT 
        COALESCE(day, 1) as day,
        month,
        year,
        suma_inceput,
        suma_sfarsit,
        profit,
        ROUND((profit / suma_inceput * 100), 2) as profit_percent
       FROM entries 
       ORDER BY year DESC, month DESC, COALESCE(day, 1) DESC`
    );
    res.json(entries);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get total profit with optional filter
app.get('/api/profit/total', async (req, res) => {
  try {
    const { filter, startYear, startMonth, startDay, endYear, endMonth, endDay } = req.query;
    
    let whereClause = '';
    let params = [];
    
    if (filter === 'current_month') {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      whereClause = 'WHERE year = ? AND month = ?';
      params = [currentYear, currentMonth];
    } else if (filter === 'last_month') {
      const now = new Date();
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastYear = lastMonth.getFullYear();
      const lastMonthNum = lastMonth.getMonth() + 1;
      whereClause = 'WHERE year = ? AND month = ?';
      params = [lastYear, lastMonthNum];
    } else if (filter === 'custom' && startYear && startMonth && endYear && endMonth) {
      whereClause = `WHERE (year > ? OR (year = ? AND month > ?) OR (year = ? AND month = ? AND COALESCE(day, 1) >= ?))
                     AND (year < ? OR (year = ? AND month < ?) OR (year = ? AND month = ? AND COALESCE(day, 1) <= ?))`;
      params = [
        parseInt(startYear), parseInt(startYear), parseInt(startMonth),
        parseInt(startYear), parseInt(startMonth), parseInt(startDay || 1),
        parseInt(endYear), parseInt(endYear), parseInt(endMonth),
        parseInt(endYear), parseInt(endMonth), parseInt(endDay || 31)
      ];
    }
    
    // Build query with filter
    // First get the total profit
    const profitResult = await dbGet(
      `SELECT COALESCE(SUM(profit), 0) as total_profit FROM entries ${whereClause}`,
      params.length > 0 ? params : []
    );
    
    // Get the first entry suma_inceput in the filtered range
    const firstEntry = await dbGet(
      `SELECT suma_inceput FROM entries ${whereClause} ORDER BY year ASC, month ASC, COALESCE(day, 1) ASC LIMIT 1`,
      params.length > 0 ? params : []
    );
    
    const totalStart = firstEntry ? parseFloat(firstEntry.suma_inceput || 0) : 0;
    const totalProfit = parseFloat(profitResult?.total_profit || 0);
    const totalEnd = totalStart + totalProfit;
    
    const result = {
      total_profit: totalProfit,
      total_start: totalStart,
      total_end: totalEnd
    };
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Export to Excel
app.get('/api/export/excel', async (req, res) => {
  try {
    const { filter, startYear, startMonth, startDay, endYear, endMonth, endDay } = req.query;
    
    let whereClause = '';
    let params = [];
    
    if (filter === 'current_month') {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      whereClause = 'WHERE year = ? AND month = ?';
      params = [currentYear, currentMonth];
    } else if (filter === 'last_month') {
      const now = new Date();
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastYear = lastMonth.getFullYear();
      const lastMonthNum = lastMonth.getMonth() + 1;
      whereClause = 'WHERE year = ? AND month = ?';
      params = [lastYear, lastMonthNum];
    } else if (filter === 'custom' && startYear && startMonth && endYear && endMonth) {
      whereClause = `WHERE (year > ? OR (year = ? AND month > ?) OR (year = ? AND month = ? AND COALESCE(day, 1) >= ?))
                     AND (year < ? OR (year = ? AND month < ?) OR (year = ? AND month = ? AND COALESCE(day, 1) <= ?))`;
      params = [
        parseInt(startYear), parseInt(startYear), parseInt(startMonth),
        parseInt(startYear), parseInt(startMonth), parseInt(startDay || 1),
        parseInt(endYear), parseInt(endYear), parseInt(endMonth),
        parseInt(endYear), parseInt(endMonth), parseInt(endDay || 31)
      ];
    }
    
    const entries = await dbAll(
      `SELECT 
        COALESCE(day, 1) as day,
        month,
        year,
        suma_inceput,
        suma_sfarsit,
        profit 
       FROM entries 
       ${whereClause}
       ORDER BY year, month, COALESCE(day, 1)`,
      params
    );
    
    const worksheet = XLSX.utils.json_to_sheet(entries.map(e => ({
      Zi: e.day || 1,
      Luna: e.month,
      An: e.year,
      'Suma Inceput': e.suma_inceput,
      'Suma Sfarsit': e.suma_sfarsit,
      Profit: e.profit
    })));
    
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Profit Lunar');
    
    const excelPath = path.join(__dirname, 'Etoro_export.xlsx');
    XLSX.writeFile(workbook, excelPath);
    
    res.download(excelPath);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, async () => {
  await initDatabase();
  console.log(`Server running on http://localhost:${PORT}`);
});
