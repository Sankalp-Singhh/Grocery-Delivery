import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import bcrypt from "bcrypt";

//get admmin dashboeard data
export const getAdminStats = async (req: Request, res: Response) => {
    const [totalOrders, totalProducts, totalUsers,outOfStockProducts,
    totalPartners,
    recentOrders] = await Promise.all([
        prisma.order.count({where: {NOT: [{paymentMethod: "card", isPaid: false}]}}),
        prisma.user.count(),
        prisma.product.count(),
        prisma.product.count({where:{stock: 0}}),
        prisma.deliveryPartner.count(),
        prisma.order.findMany({
            where: {NOT: [{paymentMethod: "card", isPaid: false}]},
            orderBy: {createdAt: "desc"},
            take: 8,
            include: {
                user: {
                    select: {
                        name: true,
                        email: true
                    }
                },
                deliveryPartner: {
                    select: {
                        name: true,
                        email: true
                    }
                }
        }
    }),
])
res.json({
    totalOrders,
    totalUsers,
    totalProducts,
    outOfStockProducts,
    totalPartners,
    recentOrders
})
}

//Get Delivery Partner List For admin Dashboard
export const getDeliveryPartners = async (req: Request, res: Response) => {
    const partners = await prisma.deliveryPartner.findMany({
        orderBy: {createdAt: "desc"}
    })
    res.json(partners)
}

//Create delivery partner profile
export const createDeliveryPartner = async (req: Request, res: Response) => {
    const {name, email, password, vehicleType, phone} = req.body;
    if(!name || !email || !password || !phone){
        res.status(400).json({message: "Please provide all required fields"})
        return;
    }

    const hashedPassword = await bcrypt.hash(password, 10)
    const partner = await prisma.deliveryPartner.create({
        data: {
            name,
            email : email.toLowerCase(),
            password: hashedPassword,
            vehicleType,
            phone
        }
    })
    res.status(201).json({partner})
}

// Update delivery partner profile
export const updateDeliveryPartner = async (req: Request, res: Response) => {
    const { name, vehicleType, phone, isActive } = req.body;

    const data: {
        name?: string;
        vehicleType?: string;
        phone?: string;
        isActive?: boolean;
    } = {};

    if (name !== undefined) data.name = name;
    if (phone !== undefined) data.phone = phone;
    if (vehicleType !== undefined) data.vehicleType = vehicleType;

    if (typeof isActive === "boolean") {
        data.isActive = isActive;
    }

    if (Object.keys(data).length === 0) {
        res.status(400).json({ message: "No fields provided for update" });
        return;
    }

    try {
        const partner = await prisma.deliveryPartner.update({
            where: { id: req.params.id as string },
            data,
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                vehicleType: true,
                isActive: true,
                createdAt: true
            }
        });

        res.json({
            message: "Delivery partner updated successfully",
            partner
        });

    } catch (error) {
        console.error("Update delivery partner error:", error);

        res.status(404).json({
            message: "Delivery partner not found or update failed"
        });
    }
};

//assign delivery partner to order
export const assignDeliveryPartnerToOrder = async (req: Request, res: Response) => {
    const {partnerId} = req.body;

    const order = await prisma.order.findUnique({
        where: {id: req.params.id as string}
    })

    const partner = await prisma.deliveryPartner.findUnique({
        where: {id: partnerId}
    })

    const otp = String(Math.floor(100000 + Math.random() * 900000));

    let status = order!.status;

    const history: any[] = Array.isArray(order?.statusHistory) ? order!.statusHistory : [];
    if(order!.status === "Placed" || order!.status === "Confirmed"){
        status = "Assigned";
        history.push({
            status: "Assigned",
            note: `Order assigned to delivery partner ${partner?.name}`,
            timestamp: new Date()
        })
    }

await prisma.order.update({
  where: { id: req.params.id as string },
  data: {
    deliveryPartnerId: partner!.id,
    deliveryOtp: otp,   // ✅ correct casing
    status,
    statusHistory: history
  }
})

    res.json({order})
}
