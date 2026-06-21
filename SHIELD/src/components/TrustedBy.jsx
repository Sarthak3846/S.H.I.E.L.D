import React from 'react';

const TrustedBy = () => {
  return (
    <div className="w-full mt-24 border-t border-gray-100 pt-12 flex flex-col items-center mb-10">
      <p className="text-gray-400 text-sm font-medium mb-8">
        Trusted by world-recognized brands
      </p>
      
      <div className="flex flex-wrap items-center justify-center gap-12 md:gap-20 opacity-70 grayscale">
        {/* Placeholder text for logos - Replace with actual SVGs when available */}
        <h2 className="text-2xl font-bold tracking-tighter text-black flex items-center gap-2">
          <span className="text-3xl">◎</span> NTT DATA
        </h2>
        <h2 className="text-2xl font-bold tracking-widest text-black uppercase">
          Fluidra
        </h2>
        <h2 className="text-2xl font-bold text-black flex items-center gap-1">
          <span className="text-3xl">⚙</span> OpenWeb
        </h2>
        <h2 className="text-2xl font-bold text-black tracking-tight flex items-center gap-1">
          <span className="text-3xl">♣</span> cedar
        </h2>
      </div>
    </div>
  );
};

export default TrustedBy;