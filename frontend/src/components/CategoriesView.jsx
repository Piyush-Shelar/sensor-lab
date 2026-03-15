import React, { useEffect, useState } from 'react';

const CategoriesView = ({ onSelectCategory }) => {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        // Fetch from localhost:3000 where backend is running
        fetch('http://localhost:3000/api/database')
            .then(res => {
                if (!res.ok) throw new Error('Network response was not ok');
                return res.json();
            })
            .then(data => {
                setCategories(data.categories || []);
                setLoading(false);
            })
            .catch(err => {
                console.error("Failed to fetch categories:", err);
                setError(err.message);
                setLoading(false);
            });
    }, []);

    if (loading) return <div className="text-center p-8 text-forest-800 font-medium">Loading categories...</div>;
    if (error) return <div className="text-center p-8 text-red-600 font-medium">Error linking to backend: {error}</div>;

    return (
        <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
            <h1 className="text-3xl font-bold text-center text-forest-900 mb-8 tracking-tight">Select a Category</h1>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {categories.map((category) => (
                    <button
                        key={category.category_name}
                        onClick={() => onSelectCategory(category)}
                        className="glass-card flex items-center justify-center p-12 hover:bg-forest-100 transition-colors cursor-pointer group"
                    >
                        <h2 className="text-xl font-semibold text-forest-800 group-hover:text-forest-900">
                            {category.category_name}
                        </h2>
                    </button>
                ))}
            </div>
        </div>
    );
};

export default CategoriesView;
