// App.tsx
import { Link } from "react-router-dom";


export default function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Üst bar */}
      <header className="flex justify-between items-center p-4 bg-white shadow">
        <h1 className="text-2xl font-bold text-blue-600">
          PVC Teklif Sistemi
        </h1>
        <div className="flex gap-4">
          <Link to="/sepet" className="text-gray-700 hover:text-blue-600">
            🛒 Sepet
          </Link>
          <Link to="/admin" className="text-gray-700 hover:text-red-600">
            Admin
          </Link>
        </div>
      </header>

      {/* İçerik */}
      <main className="p-6">
        <h2 className="text-xl font-semibold mb-4">Modeller</h2>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          <Link
            to="/model/1"
            className="p-6 bg-white shadow rounded-xl hover:shadow-lg transition"
          >
            <img
              src="https://via.placeholder.com/150"
              alt="Kapı"
              className="w-full h-32 object-cover rounded"
            />
            <h3 className="mt-2 text-lg font-medium text-gray-800">Kapı</h3>
          </Link>

          <Link
            to="/model/2"
            className="p-6 bg-white shadow rounded-xl hover:shadow-lg transition"
          >
            <img
              src="https://via.placeholder.com/150"
              alt="Pencere"
              className="w-full h-32 object-cover rounded"
            />
            <h3 className="mt-2 text-lg font-medium text-gray-800">Pencere</h3>
          </Link>
        </div>
      </main>
    </div>
  );
}
