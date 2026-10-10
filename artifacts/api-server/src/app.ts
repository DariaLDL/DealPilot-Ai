import express, { type Express, type ErrorRequestHandler } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();
const sessionSecret = process.env.SESSION_SECRET;

if (!sessionSecret) {
  throw new Error("SESSION_SECRET must be set to isolate anonymous workspaces");
}

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(cookieParser(sessionSecret));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

const apiErrorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = error?.status === 413 ? 413 : error?.status === 400 ? 400 : 500;
  logger.error({ errorName: error instanceof Error ? error.name : 'Error', status }, 'API request failed');
  res.status(status).json({ error: status === 413 ? 'Файл слишком большой. Максимум — 1 МБ CSV.' : status === 400 ? 'Некорректный JSON-запрос.' : 'Не удалось выполнить запрос. Попробуйте ещё раз.' });
};
app.use(apiErrorHandler);

export default app;
