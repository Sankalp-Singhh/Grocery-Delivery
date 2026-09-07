import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";

//Get user Addresses
//GET /api /addresses
export const getAddresses = async(req: Request, res: Response) =>{
    const addresses = await prisma.address.findMany({
        where: {userId: req.user!.id},
        orderBy: {createdAt: "asc"}
})
res.json({addresses})
}

//Add address
//POST /api/addresses
export const addAddress = async(req: Request, res: Response) =>{
    const {label, address, city, state, zip, isDefault, lat, lng} = req.body;

    //Require Coordinates
    if(!lat || !lng){
        return res.status(400).json({message: "Location Coordinates are required please enable location services on your device and try again."});
    }

    const currentDefaultAddress = await prisma.address.findMany({   
        where: {userId: req.user!.id}
    })

    let makeDefault = isDefault;

    if(currentDefaultAddress.length === 0){
        makeDefault = true;
    }

    if(makeDefault){
        await prisma.address.updateMany({
            where: {userId: req.user!.id},
            data: {isDefault: false}
        });
    }

    await prisma.address.create({
        data: {
            userId: req.user!.id,
            label,
            address,
            city,
            state,
            zip,
            isDefault: makeDefault,
            lat: Number(lat),
            lng: Number(lng)
        }
    })
    const addresses = await prisma.address.findMany({
        where: {userId: req.user!.id},
        orderBy: {createdAt: "asc"}
    })
    res.status(201).json({addresses})
    
}

//Update address
//PUT /api/addresses/:id
export const updateAddress = async(req: Request, res: Response) =>{
    const {label, address, city, state, zip, isDefault, lat, lng} = req.body;

    //Require Coordinates
    if(!lat || !lng){
        return res.status(400).json({message: "Location Coordinates are required please enable location services on your device and try again."});
    }
    if (isDefault) {
        await prisma.address.updateMany({
            where: {userId: req.user!.id},
            data: {isDefault: false}
        })
    }
    const data:any ={};
    if(label) data.label = label;
    if(address) data.address = address;
    if(city) data.city = city;
    if(state) data.state = state;
    if(zip) data.zip = zip;
    if(isDefault !== undefined) data.isDefault = isDefault;
    if(lat) data.lat = Number(lat);
    if(lng) data.lng = Number(lng);

    try{
        await prisma.address.update({
            where: {id: req.params.id as string},
            data,
        })
    } catch (err) {
        return res.status(404).json({message: "Address not found"});
    }
    const addresses = await prisma.address.findMany({
        where: {userId: req.user!.id},
        orderBy: {createdAt: "asc"}
    })
    res.json({addresses})
}


// Delete address
// DELETE /api/addresses/:id
export const deleteAddress = async (req: Request, res: Response) => {
    try {
        const addressId = String(req.params.id);

        // Check if the address exists and belongs to the logged-in user
        const address = await prisma.address.findFirst({
            where: {
                id: addressId,
                userId: req.user!.id,
            },
        });

        if (!address) {
            return res.status(404).json({
                message: "Address not found",
            });
        }

        // Delete the address
        await prisma.address.delete({
            where: {
                id: addressId,
            },
        });

        // Get remaining addresses
        const addresses = await prisma.address.findMany({
            where: {
                userId: req.user!.id,
            },
            orderBy: {
                createdAt: "asc",
            },
        });

        res.json({ addresses });

    } catch (error: any) {
        console.error("❌ Error deleting address:", error);

        res.status(500).json({
            message: error.message || "Failed to delete address",
        });
    }
};

