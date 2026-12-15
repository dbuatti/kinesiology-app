import type { ReactNode } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ChevronLeft, Printer } from "lucide-react";

interface PrintLayoutProps {
  title: string;
  children: ReactNode;
}

const PrintLayout = ({ title, children }: PrintLayoutProps) => {
  const navigate = useNavigate();
  const location = useLocation();

  // If the page was opened directly (new tab / bookmark), there is no
  // in-app history entry to go back to — send the user to the Print Hub.
  const goBack = () => {
    if (location.key === "default") navigate("/library?tab=print");
    else navigate(-1);
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4 print:p-0 print:bg-card">
      <div className="max-w-[297mm] mx-auto mb-6 flex items-center justify-between px-2 sm:px-0 print:hidden gap-4">
        <Button
          variant="ghost"
          onClick={goBack}
          className="text-muted-foreground hover:text-foreground h-9 px-3 text-xs sm:text-sm"
        >
          <ChevronLeft size={16} className="mr-1 sm:mr-2" /> Back
        </Button>

        <h1 className="text-sm font-semibold text-foreground uppercase tracking-[0.14em]">
          {title}
        </h1>

        <Button
          onClick={() => window.print()}
          className="bg-indigo-600 hover:bg-indigo-700 text-primary-foreground rounded-xl shadow-lg font-bold h-9 px-4 text-xs sm:text-sm"
        >
          <Printer size={16} className="mr-1 sm:mr-2" /> Print
        </Button>
      </div>

      <div className="bg-background shadow-2xl print:shadow-none min-h-[210mm] w-full print:min-h-0">
        {children}
      </div>
    </div>
  );
};

export default PrintLayout;
