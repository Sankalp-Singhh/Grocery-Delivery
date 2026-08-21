import express from "express";
import { cancelDelivery, completeDelivery, getDeliveryDetails, getMyDeliveries, loginDeliveryPartner, updateDeliveryStatus, updateLiveLocation } from "../controllers/deliveryPartnerController.js";
import deliveryAuth from "../middleware/deliveryAuth.js";

const deliveryPartnerRouter = express.Router();
deliveryPartnerRouter.post('/login', loginDeliveryPartner)
deliveryPartnerRouter.get('/my-deliveries', deliveryAuth, getMyDeliveries)
deliveryPartnerRouter.get('/my-deliveries/:id', deliveryAuth, getDeliveryDetails)
deliveryPartnerRouter.put('/my-deliveries/:id/complete', deliveryAuth, completeDelivery)
deliveryPartnerRouter.put('/my-deliveries/:id/cancel', deliveryAuth, cancelDelivery)
deliveryPartnerRouter.put('/my-deliveries/:id/status', deliveryAuth, updateDeliveryStatus)
deliveryPartnerRouter.put('/my-deliveries/:id/location', deliveryAuth, updateLiveLocation)

export default deliveryPartnerRouter;