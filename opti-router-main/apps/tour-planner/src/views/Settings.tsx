import React, { useState } from 'react';
import { Card, Button, Input } from '@elements';
import { Save, Bell, Globe, Shield, Mail } from 'lucide-react';

export default function Settings() {
  const [companyName, setCompanyName] = useState('My Logistics Corp');
  const [emailNotifications, setEmailNotifications] = useState(true);
  
  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-500">Manage application preferences and system configuration.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
         {/* Navigation - Sidebar */}
         <div className="lg:col-span-3 space-y-2">
            <Card className="p-2 space-y-1">
                <button className="w-full text-left px-4 py-3 bg-brand-50 text-brand-700 font-medium rounded-lg transition-colors flex items-center">
                    <Globe className="w-4 h-4 mr-3" /> General
                </button>
                <button className="w-full text-left px-4 py-3 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors flex items-center">
                    <Bell className="w-4 h-4 mr-3" /> Notifications
                </button>
                <button className="w-full text-left px-4 py-3 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors flex items-center">
                    <Shield className="w-4 h-4 mr-3" /> Security
                </button>
                <button className="w-full text-left px-4 py-3 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors flex items-center">
                    <Mail className="w-4 h-4 mr-3" /> Integrations
                </button>
            </Card>
         </div>

         {/* Content - Main Area */}
         <div className="lg:col-span-9 space-y-6">
            <Card>
                <div className="flex items-center space-x-2 mb-6 border-b border-slate-100 pb-4">
                    <Globe className="w-5 h-5 text-slate-400" />
                    <h2 className="text-lg font-bold text-slate-900">General Information</h2>
                </div>
                
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                             <Input 
                                label="Company Name" 
                                value={companyName} 
                                onChange={(e) => setCompanyName(e.target.value)} 
                                className="max-w-xl"
                            />
                        </div>
                        <Input 
                            label="Timezone" 
                            value="UTC-5 (EST)" 
                            onChange={() => {}} 
                            placeholder="" 
                        />
                         <Input 
                            label="Currency" 
                            value="USD ($)" 
                            onChange={() => {}} 
                            placeholder="" 
                        />
                    </div>
                </div>
            </Card>

            <Card>
                <div className="flex items-center space-x-2 mb-6 border-b border-slate-100 pb-4">
                    <Bell className="w-5 h-5 text-slate-400" />
                    <h2 className="text-lg font-bold text-slate-900">Notifications</h2>
                </div>
                
                <div className="space-y-0 divide-y divide-slate-100">
                    <div className="flex items-center justify-between py-4">
                        <div>
                            <p className="font-medium text-slate-900">Email Alerts</p>
                            <p className="text-sm text-slate-500">Receive daily summaries of tour plans.</p>
                        </div>
                        <button 
                            onClick={() => setEmailNotifications(!emailNotifications)}
                            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 ${emailNotifications ? 'bg-brand-600' : 'bg-slate-200'}`}
                        >
                            <span
                                aria-hidden="true"
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${emailNotifications ? 'translate-x-5' : 'translate-x-0'}`}
                            />
                        </button>
                    </div>
                     <div className="flex items-center justify-between py-4">
                        <div>
                            <p className="font-medium text-slate-900">Tour Updates</p>
                            <p className="text-sm text-slate-500">Notify when a plan is published.</p>
                        </div>
                         <button className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 bg-brand-600`}>
                            <span aria-hidden="true" className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out translate-x-5" />
                        </button>
                    </div>
                </div>
            </Card>
            
            <div className="flex justify-end pt-4">
                <Button>
                    <Save className="w-4 h-4 mr-2 inline" />
                    Save Changes
                </Button>
            </div>
         </div>
      </div>
    </div>
  );
}
