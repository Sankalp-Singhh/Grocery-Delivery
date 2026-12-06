import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";

import authRouter from "./routes/authRoutes.js";
import productRouter from "./routes/productRoutes.js";
import uploadRouter from "./routes/uploadRoutes.js";
import orderRouter from "./routes/orderRoutes.js";
import addressRouter from "./routes/addressRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import deliveryPartnerRouter from "./routes/deliveryPartnerRoutes.js";
import { stripeWebhookHandler } from "./controllers/webhooks.js";
import { serve } from "inngest/express";
import { inngest, functions } from "./inngest/index.js";

const app = express();

app.post("/api/stripe", express.raw({ type : 'application/json'}), stripeWebhookHandler);
// Middleware
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  })
);

app.use(express.json());

// Health check
app.get("/", (req: Request, res: Response) => {
  res.json({
    success: true,
    message: "Server is Live!",
  });
});

// Routes
app.use("/api/auth", authRouter);
app.use("/api/product", productRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/orders", orderRouter);
app.use("/api/addresses", addressRouter);
app.use("/api/admin", adminRouter);
app.use("/api/delivery", deliveryPartnerRouter);

// Inngest
app.use(
  "/api/inngest",
  serve({
    client: inngest,
    functions,
  })
);

// Error handler
app.use(
  (error: any, req: Request, res: Response, next: NextFunction) => {
    console.error(" Server Error:", error);

    res.status(500).json({
      message: error.message || "Internal server error",
    });
  }
);


// Only listen locally
if (process.env.NODE_ENV !== "production") {
    const port = process.env.PORT || 5000;
    
    app.listen(port, () => {
        console.log(`Server is running at http://localhost:${port}`);
    });
}
export default app;