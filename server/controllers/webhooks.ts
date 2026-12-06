
import { Request, Response } from "express";
import Stripe from "stripe";
import { prisma } from "../config/prisma.js";
import { inngest } from "../inngest/index.js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET as string;

interface OrderItem {
    productId: string;
    quantity: number;
}

// Find the order ID associated with a Stripe PaymentIntent
const getOrderId = async (
    paymentIntent: Stripe.PaymentIntent
): Promise<string | null> => {
    // First check PaymentIntent metadata
    if (paymentIntent.metadata?.orderId) {
        return paymentIntent.metadata.orderId;
    }

    // Otherwise, find the Checkout Session linked to this PaymentIntent
    const sessions = await stripe.checkout.sessions.list({
        payment_intent: paymentIntent.id,
        limit: 1,
    });

    return sessions.data[0]?.metadata?.orderId || null;
};

export const stripeWebhookHandler = async (
    request: Request,
    response: Response
) => {
    const signature = request.headers["stripe-signature"];

    if (!signature || Array.isArray(signature)) {
        response.status(400).send("Missing or invalid Stripe signature");
        return;
    }

    if (!endpointSecret) {
        console.error("STRIPE_WEBHOOK_SECRET is not configured");
        response.status(500).send("Webhook configuration error");
        return;
    }

    let event: Stripe.Event;

    // Verify Stripe webhook signature
    try {
        event = stripe.webhooks.constructEvent(
            request.body,
            signature,
            endpointSecret
        );
    } catch (error: unknown) {
        const message =
            error instanceof Error ? error.message : "Unknown signature error";

        console.error("Stripe webhook signature error:", message);
        response.status(400).send(`Webhook Error: ${message}`);
        return;
    }

    try {
        switch (event.type) {
            // Payment successful
            case "payment_intent.succeeded": {
                const paymentIntent = event.data.object as Stripe.PaymentIntent;

                console.log("Payment successful:", paymentIntent.id);

                const orderId = await getOrderId(paymentIntent);

                if (!orderId) {
                    console.error(
                        "Order ID not found for PaymentIntent:",
                        paymentIntent.id
                    );

                    response.status(200).json({
                        received: true,
                        message: "Order ID not found",
                    });
                    return;
                }

                // Mark the order as paid and decrease stock only once.
                // This prevents duplicate Stripe webhook events from
                // deducting stock multiple times.
                const result = await prisma.$transaction(async (tx) => {
                    const updated = await tx.order.updateMany({
                        where: {
                            id: orderId,
                            isPaid: false,
                        },
                        data: {
                            isPaid: true,
                        },
                    });

                    // Already paid or order does not exist
                    if (updated.count === 0) {
                        return null;
                    }

                    const order = await tx.order.findUnique({
                        where: { id: orderId },
                    });

                    if (!order) {
                        throw new Error(`Order not found: ${orderId}`);
                    }

                    const orderItems = Array.isArray(order.items)
    ? (order.items as unknown as OrderItem[])
    : [];

                    // Decrease product stock
                    for (const item of orderItems) {
                        if (
                            !item.productId ||
                            !Number.isInteger(item.quantity) ||
                            item.quantity <= 0
                        ) {
                            console.error("Invalid order item:", item);
                            continue;
                        }

                        await tx.product.update({
                            where: {
                                id: item.productId,
                            },
                            data: {
                                stock: {
                                    decrement: item.quantity,
                                },
                            },
                        });
                    }

                    return {
                        order,
                        orderItems,
                    };
                });

                // Send Inngest events only when this webhook
                // successfully marked the order as paid.
                if (result) {
                    await inngest.send({
                        name: "order.paid",
                        data: {
                            orderId: result.order.id,
                        },
                    });

                    for (const item of result.orderItems) {
                        if (item.productId) {
                            await inngest.send({
                                name: "product.stock.Updated",
                                data: {
                                    productId: item.productId,
                                },
                            });
                        }
                    }

                    console.log("Order marked as paid:", orderId);
                } else {
                    console.log(
                        "Order was already paid or does not exist:",
                        orderId
                    );
                }

                break;
            }

            // Payment failed
            case "payment_intent.payment_failed": {
                const paymentIntent = event.data.object as Stripe.PaymentIntent;

                console.log(
                    "Payment failed:",
                    paymentIntent.id,
                    paymentIntent.last_payment_error?.message
                );

                // Do not delete the order here.
                // The customer may retry the payment.
                break;
            }

            // Payment cancelled
            case "payment_intent.canceled": {
                const paymentIntent = event.data.object as Stripe.PaymentIntent;

                console.log("Payment cancelled:", paymentIntent.id);

                // Keep the unpaid order in the database.
                // You can handle cancellation separately if required.
                break;
            }

            default: {
                console.log(`Unhandled Stripe event: ${event.type}`);
                break;
            }
        }

        // Acknowledge successful webhook processing
        response.status(200).json({
            received: true,
        });
    } catch (error: unknown) {
        console.error("Stripe webhook processing error:", error);

        response.status(500).json({
            received: false,
            message:
                error instanceof Error
                    ? error.message
                    : "Webhook processing failed",
        });
    }
};
