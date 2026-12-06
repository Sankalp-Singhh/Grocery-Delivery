//create Order

import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import { Record } from "@prisma/client/runtime/client";
import { inngest } from "../inngest/index.js";
import Stripe from "stripe";

// POST /api/ orders
// POST /api/orders
export const createOrder = async (req: Request, res: Response) => {
    try {
        const { items, shippingAddress, paymentMethod } = req.body;

        // Check if order items are empty
        if (!items || items.length === 0) {
            return res.status(400).json({
                message: "No order items"
            });
        }

        // Get product IDs from request
        const productIds = items
            .map((item: any) => item.productId)
            .filter(Boolean);

        // Get actual products from database
        const products = await prisma.product.findMany({
            where: {
                id: {
                    in: productIds
                }
            }
        });

        // Create product map
        const productMap: Record<string, (typeof products)[0]> = {};

        products.forEach((product) => {
            productMap[product.id] = product;
        });

        // Check stock
        for (const item of items) {
            const product = productMap[item.productId];

            if (!product) {
                return res.status(404).json({
                    message: `Product not found: ${item.productId}`
                });
            }

            if ((product.stock ?? 0) < item.quantity) {
                return res.status(400).json({
                    message: `${product.name} is out of stock`
                });
            }
        }

        // Create order items
        const orderItems = items.map((item: any) => {
            const dbProduct = productMap[item.productId];

            return {
                product: dbProduct.id,
                name: dbProduct.name,
                image: dbProduct.image,
                price: dbProduct.price,
                quantity: item.quantity,
                unit: dbProduct.unit,
            };
        });

        // Calculate totals
        const subtotal = orderItems.reduce(
            (sum: number, item: any) =>
                sum + item.price * item.quantity,
            0
        );

        const deliveryFee = subtotal > 20 ? 0 : 1.99;

        const tax =
            Math.round(subtotal * 0.08 * 100) / 100;

        const total =
            Math.round(
                (subtotal + deliveryFee + tax) * 100
            ) / 100;

        // Create order
        const order = await prisma.order.create({
            data: {
                userId: req.user!.id,
                items: orderItems,
                shippingAddress,
                paymentMethod,
                subtotal,
                deliveryFee,
                tax,
                total,
                statusHistory: [
                    {
                        status: "placed",
                        note: "order placed successfully",
                        timestamp: new Date()
                    }
                ]
            }
        });

        if (paymentMethod === "card") {
            const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string)
            const session = await stripe.checkout.sessions.create({
            success_url: `${req.headers.origin}/orders?clear-cart=true`,
            cancel_url: `${req.headers.origin}/checkout`,
            line_items: [
                {
                price_data: {
                    currency: "usd",
                    product_data: {
                        name :" payment Groceries"
                },
                unit_amount: Math.round(total * 100),
                },
                quantity: 1,
                },
            ],
            mode: 'payment',
            metadata: {orderId: order.id}
            })
            return res.json({url : session.url})
    }
    res.json({order})

        // Decrease stock
        for (const item of orderItems) {
            await prisma.product.update({
                where: {
                    id: item.product
                },
                data: {
                    stock: {
                        decrement: item.quantity
                    }
                }
            });
        }

        // Send stock update event
        for (const item of orderItems) {
            await inngest.send({
                name: "inventory/stock.updated",
                data: {
                    productId: item.product,
                    quantity: item.quantity
                }
            });
        }

        // Send order placed event
        await inngest.send({
            name: "order/placed",
            data: {
                orderId: order.id,
                userId: req.user!.id
            }
        });

        // Return order ID to frontend
        return res.status(201).json({
            orderId: order.id,
            order
        });

    } catch (error: any) {
        console.error(" CREATE ORDER ERROR:", error);

        return res.status(500).json({
            message: error.message || "Failed to create order"
        });
    }
};
// Get user's order
//GET /api/ orders

export const getUserOrders = async(req: Request, res: Response)=>{
    const { status } = req.query;
    const where:any ={
        userId: req.user!.id,
        NOT: [{paymentMethod:"card", isPaid: false}]
    }
    if(status && status !== "all"){
        where.status = status;
    }

    const orders = await prisma.order.findMany({
        where,
        include: {deliveryPartner: {select: {name:true, phone: true}}},
        orderBy: { createdAt: "desc"},
    })

    res.json({orders})
}

// Get single order
// GET /api/orders/:id

export const getOrder = async (req: Request, res: Response)=>{
    const order = await prisma.order.findFirst({
        where: {id: req.params.id as string, userId: req.user!.id},
        include: {deliveryPartner: {select:{name:true, phone: true, avatar: true, vehicleType: true}}}
    })

    if(!order){
        return res.status(404).json({message:"Order not found"});
    }
    res.json({order})
}

//Update order status (admin)
// PUT /api/orders/:id/ status
export const updateOrderStatus = async (req:Request, res:Response)=>{
    const { status, note} = req.body;
    const order = await prisma.order.findUnique({where:{id: req.params.id as string}})

    if(!order){
        return res.status(404).json({message: "order not found"})
    }
    const history = (Array.isArray(order.statusHistory) ? order.statusHistory : []) as any[];
    history.push({status, note: note || `Order ${status.toLowerCase()}`, timeStamp: new Date()})

    const updatedOrder = await prisma.order.update({
        where: {id: req.params.id as string},
        data: {status, statusHistory: history}
    })
    res.json({order: updatedOrder})
}

//GET all orders Admin
export const getAllOrders = async(req: Request, res: Response)=>{
    const orders = await prisma.order.findMany({
        where: {NOT:[{paymentMethod:"card", isPaid: false}]},
        include: {
            user:{select:{name: true, email: true}},
            deliveryPartner: {select: {name:true, phone: true, email: true}}
        },
        orderBy: { createdAt: "desc"},
    })

    res.json({orders})
}
// GET order location
// GET/ api/orders/:id/location
export const getOrderLocation = async(req: Request, res: Response)=>{
    const order = await prisma.order.findFirst({
        where: {id: req.params.id as string, userId: req.user!.id},
        select: {liveLocation: true, status: true}
    })
    if(!order) return res.status(404).json({message:"order not found"});
    res.json({livelocation: order.liveLocation, status})
}