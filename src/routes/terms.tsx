import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage, Section } from "@/components/bite/LegalPage";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of use — Bity" },
      { name: "description", content: "The rules for using Bity, for customers and restaurants." },
    ],
  }),
  component: Terms,
});

function Terms() {
  return (
    <LegalPage
      title="Terms of use"
      intro="By using Bity you agree to these terms. They're written to be read, not just scrolled past."
    >
      <Section title="Your account">
        <ul>
          <li>You need to be at least 13 to use Bity, and 18 to use Tables.</li>
          <li>
            Keep your password to yourself. You're responsible for what happens on your account.
          </li>
          <li>
            You can delete your account any time in Profile. See our{" "}
            <Link to="/privacy" className="font-semibold text-primary underline">
              privacy policy
            </Link>{" "}
            for what that removes.
          </li>
        </ul>
      </Section>

      <Section title="Food, prices and deals">
        <ul>
          <li>
            Restaurants make the food and set their own menus, prices, hours, deals and allergy
            information. Bity shows what they post, but the restaurant is responsible for it.
          </li>
          <li>
            <b>Allergies:</b> always check with the restaurant before ordering if you have an
            allergy or a diet need. Diet tags like halal or vegan are set by the restaurant, not
            certified by Bity.
          </li>
          <li>
            Deals work as each one describes. Crew and unlock deals switch on only when the goal is
            reached, and you pay at the restaurant's counter unless the deal says otherwise.
          </li>
          <li>
            A deal can end early if the restaurant runs out. If a deal never unlocks, nobody pays.
          </li>
        </ul>
      </Section>

      <Section title="Be a good neighbour">
        <ul>
          <li>Post honest reviews about places you actually went to.</li>
          <li>No harassment, hate, threats, spam, scams or fake events.</li>
          <li>Only post photos and events you have the right to share.</li>
          <li>
            We can remove content or close accounts that break these rules, and you can report
            anything that looks wrong.
          </li>
        </ul>
      </Section>

      <Section title="Events">
        <p>
          Events are posted by restaurants, organisers and the community. Bity checks community
          events before they go live, but the organiser is responsible for the event itself. Go out
          safely, and meet up with people you know.
        </p>
      </Section>

      <Section title="For restaurants (Bity Business)">
        <ul>
          <li>
            You must be the owner of the business, or allowed by the owner to manage it on Bity. We
            verify businesses before their tools switch on.
          </li>
          <li>
            Your first 3 months after verification are free. After that, Bity charges a monthly fee
            plus a small percentage on orders paid through Bity. We'll tell you the exact pricing
            well before your free months end, and there's no contract: you can leave any time.
          </li>
          <li>Keep your menu, prices, hours and deals accurate, and honour the deals you post.</li>
          <li>Rankings on the Bity Map are never for sale. Paid placements are always labelled.</li>
        </ul>
      </Section>

      <Section title="The fine print">
        <ul>
          <li>
            We work hard to keep Bity running, but we can't promise it will always be available or
            error-free.
          </li>
          <li>
            As far as the law allows, Bity isn't responsible for losses caused by restaurants, event
            organisers or other users.
          </li>
          <li>These terms follow the laws of Manitoba and Canada.</li>
          <li>If we change these terms in a way that matters, we'll tell you in the app first.</li>
        </ul>
      </Section>
    </LegalPage>
  );
}
