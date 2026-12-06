import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Loading from "../components/Loading";
import {
  ArrowLeftIcon,
  MapPinIcon,
  PhoneIcon,
} from "lucide-react";
import type { Order } from "../types";
import OrderOTP from "../components/OrderTracking/OrderOTP";
import LiveMap from "../components/OrderTracking/LiveMap";
import OrderTimeLine from "../components/OrderTracking/OrderTimeLine";
import api from "../config/api";

const OrderTracking = () => {
  const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "$";

  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<Order | null>(null);
  const [liveLocation, setLiveLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);


// Fetch order details
useEffect(() => {
    const fetchOrder = async () => {
        if (!id) {
            setLoading(false);
            return;
        }

        try {
            console.log("Fetching order:", id);

            const { data } = await api.get(`/orders/${id}`);

            console.log("Order response:", data);

            setOrder(data.order);
        } catch (error) {
            console.error("Error fetching order:", error);
            navigate("/orders");
        } finally {
            setLoading(false);
        }
    };

    fetchOrder();
}, [id, navigate]);

// Fetch live delivery partner location every 10 seconds
useEffect(() => {
    if (
        !order ||
        ["delivered", "cancelled"].includes(order.status.toLowerCase())
    ) {
        return;
    }

    const fetchLocation = async () => {
        try {
            const { data } = await api.get(`/orders/${id}/location`);

            if (data.liveLocation?.lat != null && data.liveLocation?.lng != null) {
                setLiveLocation({
                    lat: data.liveLocation.lat,
                    lng: data.liveLocation.lng,
                });
            }

            // Update order status if it has changed
            if (data.status && data.status !== order.status) {
                setOrder((prevOrder) =>
                    prevOrder
                        ? { ...prevOrder, status: data.status }
                        : prevOrder
                );
            }
        } catch (error) {
            console.error("Error fetching live location:", error);
        }
    };

    fetchLocation();

    const interval = setInterval(fetchLocation, 10000);

    return () => clearInterval(interval);
}, [id, order?.status]);

  if (loading) {
    return <Loading />;
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-app-cream flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-app-green">
            Order not found
          </h2>

          <p className="text-sm text-app-text-light mt-2">
            We couldn't find this order.
          </p>

          <button
            onClick={() => navigate("/orders")}
            className="mt-5 px-5 py-2.5 bg-app-green text-white rounded-xl"
          >
            Back To Orders
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen mb-20 bg-app-cream">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <button
          onClick={() => navigate("/orders")}
          className="flex items-center gap-2 text-sm text-app-text-light hover:text-app-green mb-6 transition-colors"
        >
          <ArrowLeftIcon className="size-4" />
          Back To Orders
        </button>

        {/* Order ID, Date, Status */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold text-app-green">
              Order #{order.id.slice(-8).toUpperCase()}
            </h1>

            <p className="text-sm text-app-text-light mt-1">
              Placed on{" "}
              {new Date(order.createdAt).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </p>
          </div>

          <span
            className={`px-4 py-1.5 text-sm font-semibold rounded-full ${
              order.status?.toLowerCase() === "delivered"
                ? "bg-green-100 text-green-700"
                : order.status?.toLowerCase() === "cancelled"
                ? "bg-red-100 text-red-700"
                : "bg-app-orange/10 text-app-orange"
            }`}
          >
            {order.status}
          </span>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">

          {/* Left Side */}
          <div className="lg:col-span-2 space-y-6">

            {/* OTP */}
            <OrderOTP order={order} />

            {/* Live Tracking */}
            <LiveMap
              order={order}
              liveLocation={liveLocation}
            />

            {/* Timeline */}
            <OrderTimeLine order={order} />

            {/* Delivery Person */}
            {order.deliveryPartner &&
              order.status?.toLowerCase() !== "delivered" &&
              order.status?.toLowerCase() !== "cancelled" && (
                <div className="bg-white rounded-2xl p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">

                    <div className="size-11 rounded-full bg-app-green flex-center">
                      <span className="text-white font-semibold text-sm">
                        {order.deliveryPartner.name.charAt(0)}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-app-green">
                        {order.deliveryPartner.name}
                      </p>

                      <p className="text-xs text-app-text-light capitalize">
                        {order.deliveryPartner.vehicleType} Delivery Partner
                      </p>
                    </div>
                  </div>

                  <a
                    href={`tel:${order.deliveryPartner.phone}`}
                    className="p-2.5 bg-app-cream rounded-xl hover:bg-app-cream-dark transition-colors"
                  >
                    <PhoneIcon className="size-4 text-app-green" />
                  </a>
                </div>
              )}
          </div>

          {/* Right Side */}
          <div className="space-y-5">

            {/* Delivery Address */}
            <div className="bg-white rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-app-green mb-3 flex items-center gap-2">
                <MapPinIcon className="size-4" />
                Delivery Address
              </h3>

              <p className="text-sm text-app-text-light leading-relaxed">
                {order.shippingAddress?.label}
                <br />
                {order.shippingAddress?.address}
                <br />
                {order.shippingAddress?.city},{" "}
                {order.shippingAddress?.state}{" "}
                {order.shippingAddress?.zip}
              </p>
            </div>

            {/* Items */}
            <div className="bg-white rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-app-green mb-3">
                Items ({order.items?.length || 0})
              </h3>

              <div className="space-y-3">
                {order.items?.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="size-10 rounded-lg object-cover"
                    />

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-app-green truncate">
                        {item.name}
                      </p>

                      <p className="text-xs text-app-text-light">
                        x{item.quantity}
                      </p>
                    </div>

                    <span className="text-sm font-semibold">
                      {currency}{" "}
                      {(item.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Price Summary */}
              <div className="mt-4 pt-3 border-t border-app-border space-y-1.5 text-sm">

                <div className="flex justify-between">
                  <span className="text-app-text-light">
                    Subtotal
                  </span>

                  <span>
                    {currency}
                    {order.subtotal.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-app-text-light">
                    Delivery
                  </span>

                  <span>
                    {order.deliveryFee === 0
                      ? "Free"
                      : `${currency} ${order.deliveryFee.toFixed(2)}`}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-app-text-light">
                    Tax
                  </span>

                  <span>
                    {currency}
                    {order.tax.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between pt-2 border-t border-app-border font-semibold text-app-green">
                  <span className="text-app-text-light">
                    Total
                  </span>

                  <span>
                    {currency}
                    {order.total.toFixed(2)}
                  </span>
                </div>

              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderTracking;