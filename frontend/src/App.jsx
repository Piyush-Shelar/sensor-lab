import React, { useState } from 'react';
import CategoriesView from './components/CategoriesView';
import PlantsView from './components/PlantsView';
import Dashboard from './components/Dashboard';

function App() {
  const [view, setView] = useState('categories'); // 'categories', 'plants', 'monitoring'
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedPlant, setSelectedPlant] = useState(null);

  const handleSelectCategory = (category) => {
    setSelectedCategory(category);
    setView('plants');
  };

  const handleSelectPlant = (plant) => {
    setSelectedPlant(plant);
    setView('monitoring');
  };

  const handleBackToCategories = () => {
    setSelectedCategory(null);
    setView('categories');
  };

  const handleBackToPlants = () => {
    setSelectedPlant(null);
    setView('plants');
  };

  return (
    <div className="min-h-screen bg-forest-50 flex flex-col">
      {/* App Header */}
      <header className="w-full bg-forest-100 shadow-sm py-4">
        <h1 className="text-2xl font-bold text-forest-900 text-center">Plant Monitoring Dashboard</h1>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full flex flex-col">
        {view === 'categories' && (
          <CategoriesView onSelectCategory={handleSelectCategory} />
        )}
        
        {view === 'plants' && (
          <PlantsView 
            category={selectedCategory} 
            onSelectPlant={handleSelectPlant} 
            onBack={handleBackToCategories} 
          />
        )}

        {view === 'monitoring' && (
          <Dashboard 
            plant={selectedPlant} 
            onBack={handleBackToPlants} 
          />
        )}
      </main>
    </div>
  );
}

export default App;
