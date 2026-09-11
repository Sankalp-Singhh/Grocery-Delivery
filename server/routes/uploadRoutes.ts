import express from "express";
import auth from "../middleware/auth.js";
import multer from "multer";
import cloudinary from "../config/cloudinary.js";

const uploadRouter = express.Router();

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
});

uploadRouter.post(
  "/",
  auth,
  upload.single("image"),
  async (req, res) => {
    try {
      console.log("📤 Upload request received");

      // Check Cloudinary environment variables
      console.log("☁️ Cloudinary config check:", {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME
          ? "FOUND"
          : "MISSING",
        apiKey: process.env.CLOUDINARY_API_KEY
          ? "FOUND"
          : "MISSING",
        apiSecret: process.env.CLOUDINARY_API_SECRET
          ? "FOUND"
          : "MISSING",
      });

      // Check uploaded file
      if (!req.file) {
        console.log("❌ No file received");

        return res.status(400).json({
          message: "No image file provided",
        });
      }

      console.log("🖼️ File received:", {
        name: req.file.originalname,
        type: req.file.mimetype,
        size: req.file.size,
      });

      // Convert image to base64
      const b64 = Buffer.from(req.file.buffer).toString("base64");

      const dataURI =
        "data:" +
        req.file.mimetype +
        ";base64," +
        b64;

      console.log("☁️ Uploading to Cloudinary...");

      const result = await cloudinary.uploader.upload(dataURI, {
        folder: "grocery-del",
        resource_type: "image",
      });

      console.log(
        "✅ Cloudinary upload successful:",
        result.secure_url
      );

      return res.json({
        url: result.secure_url,
      });

    } catch (error: any) {
      console.error("❌ CLOUDINARY UPLOAD ERROR:", error);

      return res.status(500).json({
        message:
          error?.message ||
          "Image upload failed",
      });
    }
  }
);

export default uploadRouter;