import React from 'react';
import { 
  Shield, BrainCircuit, Cloud, Key, Lock,
  MessageSquareWarning, Database, Cpu, Fingerprint, Terminal
} from 'lucide-react';

const NetworkGraphic = () => {
  return (
    <div className="relative w-full max-w-5xl h-[500px] mt-16 flex items-center justify-center">
      {/* Central Dark Glow Area */}
      <div className="absolute w-[600px] h-[300px] bg-gradient-to-r from-gray-900 via-black to-gray-900 rounded-[100%] blur-3xl opacity-80" />
      
      {/* Central 3D representation */}
      <div className="relative z-10 flex items-center justify-center animate-float-slow">
        <div className="w-32 h-32 bg-gradient-to-b from-gray-100 to-gray-400 rounded-full flex items-center justify-center shadow-2xl border-b-8 border-gray-500 relative">
          <Shield className="w-16 h-16 text-[#d8b4fe] fill-[#d8b4fe] drop-shadow-[0_0_15px_rgba(216,180,254,0.8)]" />
        </div>
      </div>

      {/* Orbiting Nodes */}
      <Node icon={<BrainCircuit className="w-4 h-4 text-black"/>} color="bg-[#f3e8ff]" top="10%" left="30%" delay="animate-float-fast" label="AI" />
      
      {/* Replaced Github with Terminal to prevent export errors */}
      <Node icon={<Terminal className="w-4 h-4 text-white"/>} color="bg-black border border-gray-700" top="40%" left="15%" delay="animate-float-slow" />
      
      <Node icon={<Cloud className="w-4 h-4 text-white"/>} color="bg-black border border-gray-700" top="70%" left="25%" delay="animate-float-medium" label="AWS" />
      <Node icon={<Key className="w-4 h-4 text-white"/>} color="bg-black border border-gray-700" top="50%" left="28%" delay="animate-float-fast" />
      
      <Node icon={<Lock className="w-4 h-4 text-white"/>} color="bg-black border border-gray-700" top="15%" left="50%" delay="animate-float-medium" />
      
      <Node icon={<Database className="w-4 h-4 text-white"/>} color="bg-black border border-gray-700" top="65%" left="45%" delay="animate-float-slow" />
      <Node icon={<MessageSquareWarning className="w-4 h-4 text-black"/>} color="bg-[#f3e8ff]" top="80%" left="55%" delay="animate-float-fast" />
      
      <Node icon={<Cpu className="w-4 h-4 text-white"/>} color="bg-black border border-gray-700" top="20%" left="70%" delay="animate-float-slow" />
      <Node icon={<Fingerprint className="w-4 h-4 text-black"/>} color="bg-[#f3e8ff]" top="60%" left="75%" delay="animate-float-medium" />
      <Node icon={<BrainCircuit className="w-4 h-4 text-white"/>} color="bg-black border border-gray-700" top="45%" left="85%" delay="animate-float-fast" label="AI" />
    </div>
  );
};

const Node = ({ icon, color, top, left, delay, label }) => (
  <div 
    className={`absolute flex items-center justify-center rounded-full shadow-lg ${color} ${delay}`}
    style={{ top, left, width: '40px', height: '40px', transform: 'translate(-50%, -50%)' }}
  >
    {icon}
    {label && (
      <span className={`absolute text-[10px] font-bold ${color.includes('bg-black') ? 'text-white' : 'text-black'}`}>
        {label}
      </span>
    )}
  </div>
);

export default NetworkGraphic;