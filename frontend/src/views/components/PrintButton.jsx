import Icon from './Icon';

/**
 * Opens the browser's print window, where "Save as PDF" makes a file to keep or send to a teacher.
 * The page's own print styles leave out the menu and buttons. `name` becomes the PDF's file name.
 */
export default function PrintButton({ name }) {
  const print = () => {
    const before = document.title;
    document.title = `SkillBridge AI - ${name}`;
    window.print();
    document.title = before;
  };
  return <button className="btn ghost no-print" onClick={print}><Icon name="download" size={18} />Save as PDF</button>;
}
