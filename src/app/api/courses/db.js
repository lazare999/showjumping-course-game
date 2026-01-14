import Database from 'better-sqlite3';
import path from 'path';

// Database file path
const dbPath = path.join(process.cwd(), 'courses.db');
const db = new Database(dbPath);

// Create table if it doesn't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    data TEXT NOT NULL,
    isActive INTEGER DEFAULT 1
  );
`);

// Add isActive column if it doesn't exist (for existing databases)
try {
  db.exec('ALTER TABLE courses ADD COLUMN isActive INTEGER DEFAULT 1');
} catch (e) {
  // Column already exists, ignore
}

// Prepare statements
const insertCourse = db.prepare('INSERT OR REPLACE INTO courses (id, name, data, isActive) VALUES (?, ?, ?, ?)');
const getAllCourses = db.prepare('SELECT id, name, data, isActive FROM courses');
const getCourseById = db.prepare('SELECT id, name, data, isActive FROM courses WHERE id = ?');
const deleteCourse = db.prepare('DELETE FROM courses WHERE id = ?');
const updateCourse = db.prepare('UPDATE courses SET name = ?, data = ?, isActive = ? WHERE id = ?');

export {
  db,
  insertCourse,
  getAllCourses,
  getCourseById,
  deleteCourse,
  updateCourse
};
