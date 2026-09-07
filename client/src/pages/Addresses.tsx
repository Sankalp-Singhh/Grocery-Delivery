import React, { useEffect, useState } from 'react'
import type { Address } from '../types'
import { MapPinIcon, PlusIcon } from 'lucide-react'
import Loading from '../components/Loading'
import AddressCard from '../components/OrderTracking/AddressCard'
import AddressForm from '../components/AddressForm'
import { useAuth } from '../context/AuthContext'
import api from '../config/api'
import { toast } from 'react-hot-toast'

const Addresses = () => {

  const {updateUser} = useAuth()

const [addresses, setAddresses] = useState<Address[]>([])
const [loading, setLoading] = useState(true)
const [showForm, setShowForm] = useState(false)
const [editingId, setEditingId] = useState<String | null>(null)
const [form,setForm] = useState({ label: "",
                                  address:"",
                                  city:"",
                                  state:"",
                                  zip:"",
                                  isDefault: false
                                })
const resetForm = ()=>{
  setForm({label:"", address:"", city:"",state:"",zip:"",isDefault:false });
  setShowForm(false)
  setEditingId(null)
}

const getLocation = (retries = 3): Promise<{ lat: number; lng: number }> => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported"));
      return;
    }

    const attempt = (remainingRetries: number) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          if (remainingRetries > 0) {
            setTimeout(() => {
              attempt(remainingRetries - 1);
            }, 1000);
          } else {
            reject(new Error(error.message || "Unable to retrieve location"));
          }
        },
        {
          enableHighAccuracy: false,
          timeout: 15000,
          maximumAge: 60000,
        }
      );
    };

    attempt(retries);
  });
};


const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();

  console.log("🔥 ADDRESS FORM SUBMITTED");

  try {
    const coords = await getLocation().catch(() => ({
      lat: 0,
      lng: 0,
    }));

    console.log("📍 Coordinates:", coords);

    const payload = {
      ...form,
      ...coords,
    };

    console.log("📦 Address payload:", payload);

    if (editingId) {
      const { data } = await api.put(
        `/addresses/${editingId}`,
        payload
      );

      setAddresses(data.addresses);
      updateUser({ addresses: data.addresses });

      toast.success("Address updated successfully");
    } else {
      const { data } = await api.post(
        "/addresses",
        payload
      );

      setAddresses(data.addresses);
      updateUser({ addresses: data.addresses });

      toast.success("Address added successfully");
    }

    resetForm();
  } catch (error: any) {
    console.error("❌ Error saving address:", error);

    toast.error(
      error.response?.data?.message ||
      error.message ||
      "An error occurred while saving the address"
    );
  }
};


const onEditHandler = (add:Address) =>{
  setForm({
  label: add.label || "",
  address: add.address || "",
  city: add.city || "",
  state: add.state || "",
  zip: add.zip || "",
  isDefault: add.isDefault ?? false
})

        setEditingId(add.id)
        setShowForm(true)
}
useEffect(()=>{
  api.get("/addresses").then(({data})=> {
    setAddresses(data.addresses)
  }).catch((error : any)=> {
    toast.error(error.response?.data?.message || error.message || "An error occurred while fetching addresses")
  }).finally(()=>{
    setLoading(false)
  })
},[])

  return (
    <div className='min-h-screen bg-app-cream'>
      <div className='max-w-7xl mx-auto px-4 sm:px-4 lg:px-8 py-8'>

        {/**Page Header */}
        <div className='flex items-center justify-between mb-8'>
          <h1 className='text-2xl font-semibold text-app-green'>My Addresses</h1>
          <button 
          onClick={()=>{resetForm(); setShowForm(true)}}
          className='px-4 py-2 bg-app-green text-white text-sm font-semibold rounded-xl
          hover:bg-app-green-light transition-colors flex items-center gap-2'>
            <PlusIcon className='size-4'/>Add Address
          </button>
        </div>

      {/**Form Modal */}
      {showForm && <AddressForm resetForm={resetForm} handleSubmit= {handleSubmit} form = {form} setForm = {setForm} editingId={editingId} />}
      {/**Address List */}
      {
        loading ?(
          <Loading/>
        ) : addresses.length === 0 ? (
          <div className='text-center py-16'>
            <MapPinIcon className='size-16 text-app-border mx-auto mb-4'/>
            <h2 className='text-lg font-semibold text-app-green mb-2'>No Addresses Saved</h2>
            <p className='text-sm text-app-text-light'>Add an address for faster checkout</p>
          </div>
        ) : (
          <div className='space-y-4'>
            {
              addresses.map((addr)=>(
                <AddressCard key={addr.id} addr={addr} onEditHandler={onEditHandler} setAddresses={setAddresses}/>
              ))
            }
          </div>
        )
      }
      </div>
      
    </div>
  )
}

export default Addresses
