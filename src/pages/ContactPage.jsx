import { useSearchParams } from 'react-router-dom';
import Contact from '../components/Contact.jsx';
import Location from '../components/Location.jsx';
import SocialLinks from '../components/SocialLinks.jsx';

export default function ContactPage() {
  const [searchParams] = useSearchParams();
  const serviceParam = searchParams.get('service') || '';

  return (
    <div className="bg-white">
      <Contact initialSubject={serviceParam} headingLevel="page" />
      <SocialLinks />
      <Location />
    </div>
  );
}
