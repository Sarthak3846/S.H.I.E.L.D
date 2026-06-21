import React from 'react';

const Hero = () => {
  return (
    <div className="flex flex-col items-center text-center mt-12 max-w-4xl z-10">
      <h1 className="text-5xl md:text-7xl lg:text-[5.5rem] font-medium leading-[1.1] tracking-tight text-gray-300">
        Every Prompt. <span className="text-black font-semibold">Every Model.</span> Every Output.
      </h1>
      
      <p className="mt-8 text-lg md:text-xl text-gray-700 max-w-2xl font-medium leading-relaxed">
        Discover, Govern, and Secure Your Entire LLM Attack Surface. Cloud to code to AI.
      </p>
    </div>
  );
};

export default Hero;