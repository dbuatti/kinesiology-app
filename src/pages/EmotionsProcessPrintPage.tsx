import PrintLayout from "@/components/shared/PrintLayout";
import EmotionsProcessPrintable from "@/components/crm/EmotionsProcessPrintable";

const EmotionsProcessPrintPage = () => {
  return (
    <PrintLayout title="Emotions Process">
      <EmotionsProcessPrintable />
    </PrintLayout>
  );
};

export default EmotionsProcessPrintPage;
