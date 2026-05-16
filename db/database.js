import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(__dirname, 'db.json');

class DB {
  constructor() {
    this._file = FILE;
    if (!fs.existsSync(FILE)) {
      this.data = { users: [], sessions: [], loginAttempts: [] };
      fs.writeFileSync(FILE, JSON.stringify(this.data, null, 2));
    } else {
      const content = fs.readFileSync(FILE, 'utf8');
      try {
        this.data = JSON.parse(content);
        this.data.users = this.data.users || [];
        this.data.sessions = this.data.sessions || [];
        this.data.loginAttempts = this.data.loginAttempts || [];
      } catch (err) {
        console.error('Error parsing db.json:', err.message);
        throw new Error('Invalid JSON in db.json. Please fix the error in the JSON file.');
      }
    }
  }

  async read() {
    if (!fs.existsSync(this._file)) {
      this.data = { users: [], sessions: [], loginAttempts: [] };
      return;
    }
    const content = fs.readFileSync(this._file, 'utf8');
    try {
      this.data = JSON.parse(content);
      this.data.users = this.data.users || [];
      this.data.sessions = this.data.sessions || [];
      this.data.loginAttempts = this.data.loginAttempts || [];
    } catch (err) {
      console.error('Error parsing db.json:', err.message);
      throw new Error('Invalid JSON in db.json. Please fix the error in the JSON file.');
    }
  }

  async write() {
    fs.writeFileSync(this._file, JSON.stringify(this.data, null, 2));
  }
}

export default new DB();
