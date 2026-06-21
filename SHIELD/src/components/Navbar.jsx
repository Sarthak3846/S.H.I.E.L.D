import React from 'react';
import { Shield } from 'lucide-react';

const Navbar = () => {
  return (
    <nav className="flex items-center justify-between py-6 w-full bg-white z-50">
      {/* Logo */}
      <div className="flex items-center gap-2 cursor-pointer">
        <Shield className="w-8 h-8 text-black fill-black" />
        <span className="text-2xl font-bold tracking-tight text-black">shield</span>
      </div>

      {/* Navigation Links */}
      <div className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-900">
        <a href="#" className="hover:text-gray-500 transition-colors">Platform</a>
        <a href="#" className="hover:text-gray-500 transition-colors">Solution</a>
        <a href="#" className="hover:text-gray-500 transition-colors">Use Cases</a>
        <a href="#" className="hover:text-gray-500 transition-colors">Resources</a>
        <a href="#" className="hover:text-gray-500 transition-colors">Company</a>
      </div>

      {/* CTA Button */}
      <button className="bg-black text-white px-5 py-2.5 rounded text-sm font-medium hover:bg-gray-800 transition-colors">
        Book a demo
      </button>
    </nav>
  );
};

export default Navbar;