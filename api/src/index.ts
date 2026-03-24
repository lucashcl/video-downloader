import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

const PORT = process.env.PORT ?? 3000;
const NODE_ENV = process.env.NODE_ENV ?? 'development';

const app = express()
app.use(helmet())
app.use(cors());
app.use(express.json());
app.use(morgan(NODE_ENV === 'production' ? 'combined' : 'dev'));

app.get('/', (_req, res) => {
   res.status(200).json("ok");
})

app.listen(PORT, () => {
   console.log(`Server running on http://localhost:${PORT}`);
});