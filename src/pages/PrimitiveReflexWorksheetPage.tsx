
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ChevronLeft, Printer } from 'lucide-react';
import PrimitiveReflexWorksheet from '@/components/crm/PrimitiveReflexWorksheet';

const PrimitiveReflexWorksheetPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const goBack = () => {
    if (location.key === "default") navigate("/library?tab=print");
    else navigate(-1);
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4 print:p-0 print:bg-card">
      <div className="max-w-[297mm] mx-auto mb-8 flex items-center justify-between px-2 sm:px-0 print:hidden gap-4">
        <Button 
          variant="ghost" 
          onClick={goBack}
          className="text-muted-foreground hover:text-foreground h-10 px-3 text-xs sm:text-sm"
        >
          <ChevronLeft size={18} className="mr-1 sm:mr-2" /> Back to Resources
        </Button>
        
        <Button 
          onClick={() => window.print()}
          className="h-10 rounded-xl px-4 text-xs font-medium sm:text-sm"
        >
          <Printer size={18} className="mr-1 sm:mr-2" /> Print Worksheet
        </Button>
      </div>

      <div className="bg-background shadow-2xl print:shadow-none min-h-[0] w-full">
        <PrimitiveReflexWorksheet />
      </div>
    </div>
  );
};

export default PrimitiveReflexWorksheetPage;