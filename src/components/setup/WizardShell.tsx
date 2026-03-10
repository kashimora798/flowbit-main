import React from 'react';
import { useSetupWizard } from '@/contexts/SetupWizardContext';
import { Button } from '@/components/ui/button';
import { Check, Save, ArrowRight, ArrowLeft } from 'lucide-react';
import logoImg from '@/assets/logo.png';

const STEPS = [
  { num: 1, label: 'Identity', desc: 'Basic details' },
  { num: 2, label: 'Branding', desc: 'Logos & Colors' },
  { num: 3, label: 'Contact', desc: 'Reachability' },
  { num: 4, label: 'Academic', desc: 'Curriculum rules' },
  { num: 5, label: 'Financial', desc: 'Currency & Fees' },
  { num: 6, label: 'Review', desc: 'Ready to launch' },
];

interface WizardShellProps {
  children: React.ReactNode;
  onBack?: () => void;
  onNext?: () => void;
  onSaveExit?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  showBack?: boolean;
}

export default function WizardShell({ children, onBack, onNext, onSaveExit, nextLabel = 'Continue', nextDisabled = false, showBack = true }: WizardShellProps) {
  const { currentStep, completedSteps, saving } = useSetupWizard();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row font-sans selection:bg-primary/20">
      
      {/* Sidebar - Hidden on mobile, sticky on desktop */}
      <aside className="hidden md:flex flex-col w-80 bg-white border-r p-8 shrink-0 relative overflow-hidden z-10 shadow-sm transition-all">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        
        <div className="flex items-center gap-3 mb-12 relative z-10">
          <img src={logoImg} alt="App Logo" className="h-10 w-10 object-contain drop-shadow-sm" />
          <div>
            <h1 className="font-bold tracking-tight text-xl text-foreground leading-none">Institute Setup</h1>
            <p className="text-xs text-muted-foreground mt-1">Configure your workspace</p>
          </div>
        </div>

        <div className="flex-1 relative z-10">
          <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-6">Setup Progress</h3>
          <div className="space-y-6">
            {STEPS.map((step, idx) => {
              const isCompleted = completedSteps.includes(step.num) || currentStep > step.num;
              const isCurrent = currentStep === step.num;
              
              return (
                <div key={step.num} className="relative flex items-start gap-4 group">
                  {/* Connecting Line */}
                  {idx < STEPS.length - 1 && (
                    <div className={`absolute top-8 left-[1.1rem] bottom-[-24px] w-[2px] rounded-full transition-colors duration-300 ${isCompleted ? 'bg-primary/50' : 'bg-slate-100'}`} />
                  )}
                  
                  {/* Step Indicator */}
                  <div className={`relative flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-300 shadow-sm border-2 ${
                    isCompleted 
                      ? 'bg-primary text-primary-foreground border-primary shadow-primary/20 scale-100' 
                      : isCurrent 
                        ? 'bg-white text-primary border-primary ring-4 ring-primary/10 scale-105' 
                        : 'bg-white text-slate-400 border-slate-200 scale-100'
                  }`}>
                    {isCompleted ? <Check className="h-4 w-4" strokeWidth={3} /> : step.num}
                  </div>
                  
                  {/* Step Text */}
                  <div className="flex flex-col pt-1.5">
                    <span className={`text-sm font-semibold transition-colors duration-200 ${isCurrent ? 'text-primary' : isCompleted ? 'text-slate-700' : 'text-slate-400'}`}>
                      {step.label}
                    </span>
                    <span className={`text-xs transition-colors duration-200 hidden sm:block ${isCurrent ? 'text-slate-500' : 'text-slate-400'}`}>
                      {step.desc}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-auto relative z-10 pt-6 border-t flex items-center justify-between">
            <span className="text-xs text-muted-foreground flex items-center gap-2">
               {saving ? <><Save className="h-3 w-3 animate-spin text-primary" /> Auto-saving...</> : <><Check className="h-3 w-3 text-green-500" /> Saved</>}
            </span>
        </div>
      </aside>

      {/* Mobile Header (Only visible on small screens) */}
      <header className="md:hidden bg-white border-b px-5 py-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
        <div className="flex items-center gap-2">
          <img src={logoImg} alt="Logo" className="h-7 w-7 object-contain" />
          <span className="font-semibold text-foreground">Step {currentStep} <span className="text-muted-foreground font-normal">of {STEPS.length}</span></span>
        </div>
        <div className="flex items-center text-xs text-muted-foreground gap-1 bg-slate-50 px-2 py-1 rounded-full border">
          {saving ? <Save className="h-3 w-3 animate-pulse text-primary" /> : <Check className="h-3 w-3 text-green-500" />}
          {saving ? 'Saving' : 'Saved'}
        </div>
      </header>

      {/* Mobile Horizontal Progress */}
      <div className="md:hidden bg-white border-b overflow-x-auto scrollbar-hide">
        <div className="flex px-4 py-3 min-w-max gap-8 relative">
          {STEPS.map((step, idx) => {
            const isCompleted = completedSteps.includes(step.num) || currentStep > step.num;
            const isCurrent = currentStep === step.num;
            return (
              <div key={step.num} className="flex items-center gap-3">
                 <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 transition-colors ${
                    isCompleted ? 'bg-primary text-primary-foreground' :
                    isCurrent ? 'bg-primary/10 text-primary border border-primary/20' :
                    'bg-slate-100 text-slate-400'
                  }`}>
                    {isCompleted ? <Check className="h-3 w-3" /> : step.num}
                  </div>
                  <span className={`text-sm ${isCurrent ? 'font-medium text-foreground' : 'text-slate-500'}`}>{step.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-slate-50/50">
        <div className="flex-1 overflow-y-auto w-full">
          <div className="max-w-4xl mx-auto px-4 py-8 md:px-12 md:py-12 pb-32">
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
              {/* Form Content Wrapper with nice styling */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200/60 p-6 sm:p-8 relative overflow-hidden">
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-primary/10 via-primary/30 to-primary/10" />
                {children}
              </div>
            </div>
          </div>
        </div>

        {/* Floating Bottom Nav (Fixed to bottom of screen/viewport) */}
        <div className="absolute bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-slate-200/60 px-4 md:px-12 py-4 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.05)] z-20">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <Button variant="ghost" onClick={onSaveExit} className="text-slate-500 hover:text-slate-900 font-medium rounded-xl h-12 px-6">
              Save & Exit
            </Button>
            
            <div className="flex items-center gap-3">
              {showBack && currentStep > 1 && (
                <Button variant="outline" onClick={onBack} className="rounded-xl h-12 w-12 p-0 flex items-center justify-center bg-white border-slate-200 hover:bg-slate-50">
                   <ArrowLeft className="h-5 w-5" />
                </Button>
              )}
              <Button 
                onClick={onNext} 
                disabled={nextDisabled || saving} 
                className={`rounded-xl h-12 px-8 font-medium shadow-md transition-all ${nextDisabled ? 'opacity-50' : 'hover:shadow-lg hover:-translate-y-0.5'}`}
              >
                {nextLabel} {!nextLabel.includes('Launch') && <ArrowRight className="ml-2 h-4 w-4" />}
              </Button>
            </div>
          </div>
        </div>
      </main>
      
    </div>
  );
}
