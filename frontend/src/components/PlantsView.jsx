import React from 'react';

const PlantsView = ({ category, onSelectPlant, onBack }) => {
    const plants = category?.plants || [];

    const handleSelectPlant = (plant) => {
        // Notify Backend about the active plant
        fetch('http://localhost:3000/api/active-plant', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: plant.id })
        })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    onSelectPlant(plant);
                } else {
                    alert("Failed to set active plant: " + (data.error || "Unknown Error"));
                }
            })
            .catch(err => {
                console.error(err);
                alert("Could not set active plant. Backend reachable?");
            });
    };

    return (
        <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 relative">
            <button 
                onClick={onBack}
                className="absolute top-4 sm:top-6 lg:top-8 left-4 sm:left-6 lg:left-8 text-forest-800 hover:text-forest-900 font-medium flex items-center gap-2"
            >
                ← Back
            </button>
            <h1 className="text-3xl font-bold text-center text-forest-900 mb-8 tracking-tight mt-12 sm:mt-0">
                {category?.category_name} Plants
            </h1>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {plants.map((plant) => (
                    <button
                        key={plant.id}
                        onClick={() => handleSelectPlant(plant)}
                        className="glass-card flex items-center justify-center p-10 hover:bg-forest-100 transition-colors cursor-pointer group"
                    >
                        <h2 className="text-lg font-semibold text-forest-800 group-hover:text-forest-900 text-center">
                            {plant.name}
                        </h2>
                    </button>
                ))}
            </div>
        </div>
    );
};

export default PlantsView;
