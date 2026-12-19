import { InfoPage } from "@/components/InfoPage";

export const metadata = { title: "About TerpSpace" };

export default function About() {
  return <InfoPage title="About TerpSpace" showBack>
    <p>TerpSpace helps University of Maryland students plan and personalize their dorm rooms before move-in.</p>
    <p>Explore residence halls in 3D, rearrange furniture, discover new products, and see what fits in your room before making purchases.</p>
    <p>Whether you're preparing for your first semester or planning a new room layout, TerpSpace makes it easier to coordinate with roommates, decide what to bring, and make the most of your space.</p>
    <p>TerpSpace is an independent student project that will continue to grow with more residence halls, furniture options, and customization features.</p>
  </InfoPage>;
}
