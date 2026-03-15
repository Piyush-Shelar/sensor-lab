import React, { useEffect, useState } from 'react';
import io from 'socket.io-client';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Droplets, Thermometer, Wind, CloudRain } from 'lucide-react';

const SOCKET_URL = 'http://localhost:3000';

const Dashboard = ({ plant, onBack }) => {
    const [sensorData, setSensorData] = useState({
        temperature: 0,
        humidity: 0,
        co2: 0,
        dewPoint: 0,
        vpd: 0,
        healthIndicator: 0,
        suggestion: "Waiting for sensor data...",
    });

    useEffect(() => {
        const socket = io(SOCKET_URL);

        socket.on('connect', () => {
            console.log('Connected to realtime sensor stream');
        });

        socket.on('sensor_data', (data) => {
            setSensorData(data);
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    // For the Bar Chart comparing Ideal vs Current
    const idealTemp = (plant.temp.max + plant.temp.min) / 2;
    const idealHumid = (plant.humidity.max + plant.humidity.min) / 2;

    const chartData = [
        { name: 'Temp Ideal', value: idealTemp, type: 'ideal' },
        { name: 'Temp Cur', value: sensorData.temperature, type: 'current' },
        { name: 'Hum Ideal', value: idealHumid, type: 'ideal' },
        { name: 'Hum Cur', value: sensorData.humidity, type: 'current' },
    ];

    return (
        <div className="w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 relative">
            <button 
                onClick={onBack}
                className="absolute top-4 sm:top-6 lg:top-8 left-4 sm:left-6 lg:left-8 text-forest-800 hover:text-forest-900 font-medium flex items-center gap-2"
            >
                ← Back
            </button>
            
            <h1 className="text-3xl font-bold text-center text-forest-900 mb-8 tracking-tight mt-12 sm:mt-0">
                Monitoring: {plant.name}
            </h1>

            {/* Sub-grid of 5 cards. We'll use a 3-column layout where the last card might span 2 or 3 depending on screen */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                
                {/* Card 1: Health % */}
                <div className="glass-card flex flex-col items-center justify-center p-6 lg:col-span-1">
                    <h2 className="text-lg font-semibold text-forest-800 mb-2">Plant Health</h2>
                    <div className="w-32 h-32 flex justify-center">
                        <CircularProgressbar 
                            value={sensorData.healthIndicator} 
                            text={`${sensorData.healthIndicator}%`}
                            styles={buildStyles({
                                pathColor: `rgba(76, 175, 80, ${sensorData.healthIndicator / 100})`,
                                textColor: '#2d4a22',
                                trailColor: '#c8e6c9',
                            })}
                        />
                    </div>
                </div>

                {/* Card 2: CO2 ppm */}
                <div className="glass-card flex flex-col items-center justify-center p-6 lg:col-span-1">
                    <h2 className="text-lg font-semibold text-forest-800 mb-2">CO2 Level</h2>
                    <div className="w-32 h-32 flex justify-center">
                        <CircularProgressbar 
                            value={sensorData.co2} 
                            maxValue={2000}
                            text={`${sensorData.co2} ppm`}
                            styles={buildStyles({
                                pathColor: sensorData.co2 > 1000 ? '#f44336' : '#2196f3',
                                textColor: '#2d4a22',
                                trailColor: '#bbdefb',
                                textSize: '14px'
                            })}
                        />
                    </div>
                </div>

                {/* Card 3: VPD */}
                <div className="glass-card flex flex-col items-center justify-center p-6 lg:col-span-1">
                    <h2 className="text-lg font-semibold text-forest-800 mb-4 flex items-center gap-2">
                        <Wind className="w-5 h-5" /> VPD (kPa)
                    </h2>
                    <div className="text-5xl font-bold text-forest-900">
                        {sensorData.vpd}
                    </div>
                </div>

                {/* Card 4: Dew Point */}
                <div className="glass-card flex flex-col items-center justify-center p-6 lg:col-span-1">
                    <h2 className="text-lg font-semibold text-forest-800 mb-4 flex items-center gap-2">
                        <CloudRain className="w-5 h-5" /> Dew Point
                    </h2>
                    <div className="text-5xl font-bold text-forest-900">
                        {sensorData.dewPoint}°C
                    </div>
                </div>

                {/* Card 5: Bar Chart (Spans 2 columns on large screens) */}
                <div className="glass-card flex flex-col items-center justify-center p-6 lg:col-span-2">
                    <h2 className="text-lg font-semibold text-forest-800 mb-4">Current vs Ideal</h2>
                    <div className="w-full h-48">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <XAxis dataKey="name" tick={{fill: '#2d4a22', fontSize: 12}} />
                                <YAxis tick={{fill: '#2d4a22', fontSize: 12}} />
                                <Tooltip cursor={{fill: 'rgba(232, 245, 233, 0.5)'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)'}} />
                                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                                    {chartData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.type === 'ideal' ? '#c8e6c9' : '#2d4a22'} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Footer / Suggestions (Full width at bottom) */}
            <div className="glass-card bg-forest-100/80 border-forest-200/50 w-full p-6 text-center">
                <h2 className="text-xl font-bold text-forest-900 mb-2">Recommendation</h2>
                <p className="text-lg text-forest-800 italic">
                    {sensorData.suggestion}
                </p>
            </div>
        </div>
    );
};

export default Dashboard;
