import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { downloadRoute } from './modules/download/downloadRoute.js';
import { env } from './lib/env.js';
import { auth } from './middleware/auth.js';
import { db } from './db/mongo.js';

const app = express()
app.use(helmet())
app.use(cors());
app.use(express.json());
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(auth)

app.get('/', (_req, res) => {
   res.status(200).json("ok");
})

app.use("/downloads", downloadRoute)

app.listen(env.PORT, () => {
   console.log(`Server running on http://localhost:${env.PORT}`);
});

const shutdown = async () => {
   console.log('Closing server...');
   await db.client.close()
   process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
