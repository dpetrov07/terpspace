import { InfoPage } from "@/components/InfoPage";

export const metadata = { title: "Contact" };

export default function Contact() {
  return <InfoPage title="Contact">
    <p>I’m Daniel Petrov, the developer behind TerpSpace. I’m a junior at the University of Maryland studying Computer Science with a Business minor. I’m passionate about software engineering, AI, and building useful tools for students.</p>
    <ul className="contact-links">
      <li><a href="mailto:danielpetrovmd@gmail.com">danielpetrovmd@gmail.com</a></li>
      <li><a href="https://www.linkedin.com/in/daniel-petrov-md">LinkedIn</a></li>
    </ul>
  </InfoPage>;
}
