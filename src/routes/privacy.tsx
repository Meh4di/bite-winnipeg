import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, Section } from "@/components/bite/LegalPage";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy policy — Bity" },
      {
        name: "description",
        content: "What Bity collects, why, who sees it, and how to delete it.",
      },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="Bity is a Winnipeg app for finding food, deals and things to do with friends. This page explains, in plain words, what we collect, why, who can see it, and how you can delete it. We follow Canada's privacy law (PIPEDA)."
    >
      <Section title="What we collect">
        <ul>
          <li>
            <b>Your account:</b> your name, email, username, profile photo if you add one, and your
            birth date (used only to keep under-18s out of Tables).
          </li>
          <li>
            <b>What you do in Bity:</b> restaurants you follow, friends, stamps, orders and pickups,
            reviews and ratings, votes on the map, deals and crew deals you join, events you mark
            Going or Interested, events you post, and spots you ask to join Bity.
          </li>
          <li>
            <b>Interest counts:</b> when you open a restaurant's page or tap Directions, we count it
            once per hour so the restaurant can see how many people Bity sent them.
          </li>
          <li>
            <b>Photos you upload:</b> for reviews, events, or your restaurant.
          </li>
          <li>
            <b>Restaurant owners:</b> business details and the documents you send to get verified.
            Documents are private and only seen by the Bity team.
          </li>
        </ul>
      </Section>

      <Section title="What we don't do">
        <ul>
          <li>We never sell your personal information.</li>
          <li>
            We don't track your location. If you tap the location button on the map, your phone uses
            it to show where you are and sort spots by distance. It isn't saved.
          </li>
          <li>We don't show you to strangers. The social side is friends only.</li>
        </ul>
      </Section>

      <Section title="Who can see what">
        <ul>
          <li>
            <b>Friends</b> (people who follow you and whom you follow back) can see your activity,
            like a stamp or a review, at least an hour after it happens, and which events you're
            going to.
          </li>
          <li>
            <b>Restaurants</b> see your first name and pickup code on your orders and deals, and
            totals such as visits and followers. They never see your location or email.
          </li>
          <li>
            <b>Everyone</b> can see reviews you write, events you post, and the public counts on
            deals and events.
          </li>
          <li>You can block anyone, which hides you from each other.</li>
        </ul>
      </Section>

      <Section title="Why we use it">
        <ul>
          <li>To run the app: your account, friends, deals, orders, stamps and events.</li>
          <li>To show restaurants honest numbers about the customers Bity sends them.</li>
          <li>To keep Bity safe: verifying businesses, stopping spam and fake reviews.</li>
          <li>To fix bugs and improve Bity.</li>
        </ul>
      </Section>

      <Section title="Companies that help us run Bity">
        <p>
          We use trusted service providers to host the app and its database, show maps
          (OpenStreetMap / OpenFreeMap), and show the weather (Open-Meteo). When card payments or
          delivery are turned on, the payment company and the delivery company get what they need to
          complete your order. Your information may be stored or processed outside Canada, including
          in the United States.
        </p>
      </Section>

      <Section title="Keeping and deleting your information">
        <ul>
          <li>
            You can delete your account any time in <b>Profile → Delete account</b>. This removes
            your profile, friends, activity, reviews, stamps, votes, deal sign-ups and event RSVPs.
          </li>
          <li>
            Restaurants keep a record of past orders for their bookkeeping, but with your name and
            account removed.
          </li>
          <li>
            Photos you uploaded may take a little longer to disappear from our storage after you
            delete your account.
          </li>
        </ul>
      </Section>

      <Section title="Your rights">
        <p>
          You can ask to see the personal information we hold about you, ask us to correct it, or
          withdraw your consent by deleting your account. You can also contact the Office of the
          Privacy Commissioner of Canada if you have a concern.
        </p>
      </Section>

      <Section title="Age">
        <p>You need to be at least 13 to use Bity. Tables (meeting up with friends) are 18+.</p>
      </Section>

      <Section title="Changes">
        <p>
          If we change this policy in a way that matters, we'll tell you in the app before it takes
          effect.
        </p>
      </Section>
    </LegalPage>
  );
}
