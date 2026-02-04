import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Cano from 'cano-koa';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = new Cano(__dirname);

export default app.up();
