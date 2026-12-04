import express from "express";
import auth from "../middleware/auth.js";
import multer from "multer";
import cloudinary from "../config/cloudinary.js";

const uploadRouter = express.Router();

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

uploadRouter.post(
  "/",
  auth,
  upload.single("image"),
  async (req, res) => {
    try {
      console.log("========== IMAGE UPLOAD START ==========");

      console.log("Cloudinary environment:", {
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

      console.log("File:", req.file
        ? {
            name: req.file.originalname,
            type: req.file.mimetype,
            size: req.file.size,
          }
        : "NO FILE"
      );

      if (!req.file) {
        return res.status(400).json({
          message: "No image file provided",
        });
      }

      const base64 = req.file.buffer.toString("base64");

      const dataURI =
        `data:${req.file.mimetype};base64,${base64}`;

      console.log("Uploading to Cloudinary...");

      const result = await cloudinary.uploader.upload(
        dataURI,
        {
          folder: "grocery-del",
          resource_type: "image",
        }
      );

      console.log("Cloudinary success:", result.secure_url);

      console.log("========== IMAGE UPLOAD END ==========");

      return res.status(200).json({
        url: result.secure_url,
      });

    } catch (error: any) {

      console.error("========== UPLOAD ERROR ==========");
      console.error("Error:", error);
      console.error("Message:", error?.message);
      console.error("Name:", error?.name);
      console.error("HTTP code:", error?.http_code);
      console.error("Stack:", error?.stack);
      console.error("===================================");

      return res.status(500).json({
        message: error?.message || "Image upload failed",
        error: error?.name || "Unknown error",
      });
    }
  }
);

export default uploadRouter;