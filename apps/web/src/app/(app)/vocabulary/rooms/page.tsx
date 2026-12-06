import type { Metadata } from "next";

import { PageHeader } from "@/components/app-shell/page-header";
import { VocabularyRooms } from "@/components/rooms/vocabulary-rooms";

export const metadata: Metadata = { title: "Word rooms" };

/** The vocabulary rooms: a kitchen, a restaurant and a city square full of German nouns. */
export default function VocabularyRoomsPage() {
  return (
    <>
      <PageHeader
        title="Word rooms"
        description="A kitchen, a restaurant and a city square, each full of German words. Choose an object to see its article, plural, meaning and an example, and add it to your reviews."
      />
      <VocabularyRooms />
    </>
  );
}
