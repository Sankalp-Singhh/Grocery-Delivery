import { MailIcon } from "lucide-react"

const Newsletter = () => {
  return (
    <section className="bg-white py-20 px-4 sm:px-6 lg:px-8 rounded-3xl mx-auto shadow-sm mt-32 mb-20">
      <div className="max-w-2xl mx-auto text-center">
        <div className="w-16 h-16 bg-white rounded-xl flex items-center justify-center mx-auto mb-6 shadow">
          <MailIcon className="w-8 h-8 text-app-green" strokeWidth={1.5} />
        </div>

        <h2 className="text-3xl font-semibold text-app-green mb-4">
          Subscribe to our Newsletter
        </h2>
        <p className="text-app-text-light mb-8 text-base">
          Get weekly updates on fresh produce, seasonal offers, and exclusive discounts right to your inbox.
        </p>

        <form onSubmit={(e)=>e.preventDefault()}
        className="flex items-center justify-center gap-3 max-w-md mx-auto">
          <input
            type="email"
            placeholder="Enter your email"
            className="flex-1 px-4 py-2 rounded-full border border-app-border focus:outline-none focus:ring-2 focus:ring-app-green"
          />
          <button
            type="submit"
            className="px-6 py-2 rounded-full bg-app-green text-white font-medium hover:bg-app-green-dark transition-colors"
          >
            Subscribe
          </button>
        </form>
      </div>
    </section>
  )
}

export default Newsletter
