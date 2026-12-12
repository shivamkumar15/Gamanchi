import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { PageShell } from './Layout';
import { useContent } from './lib/content';
import { formatPrice, HANDLING_AND_OTHER_FEE } from './lib/shopify';

const LAST_UPDATED = '12 December 2026';

interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/**
 * Scrolls to a section. In-page `#id` anchors are not usable here because the
 * hash is the router: `#who-we-are` would be read as an unknown route.
 */
function jumpTo(id: string) {
  const heading = document.getElementById(`${id}-title`);
  if (!heading) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  heading.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  heading.focus({ preventScroll: true });
}

function MailLink({ address }: { address: string }) {
  return <a href={`mailto:${address}`}>{address}</a>;
}

function privacySections(email: string): LegalSection[] {
  const mail = <MailLink address={email} />;
  return [
    {
      id: 'who-we-are',
      title: 'Who we are',
      body: (
        <>
          <p>
            This Privacy Policy explains how Gamanchi&rsquo;s (&ldquo;we&rdquo;, &ldquo;us&rdquo;) handles your
            personal information when you visit gamanchis.com or buy our soaps. We deliver within India only.
            It should be read alongside our <a href="#/terms">Terms of Service</a>, which explain the rules for
            using the website and shopping with us.
          </p>
          <p>You do not need an account to shop with us, so we never ask you for a password.</p>
          <p>
            If anything here is unclear, please write to <MailLink address={email} />. We are happy to explain.
          </p>
        </>
      ),
    },
    {
      id: 'information-we-collect',
      title: 'Information we collect',
      body: (
        <>
          <p>We collect only what we need to fulfil your order and look after you as a customer.</p>
          <h3>When you order</h3>
          <p>
            Your full name, email address, mobile number and delivery address: the street address, flat and
            landmark, city, state and PIN code.
          </p>
          <h3>About your order</h3>
          <p>
            The soaps you buy and how many, the prices, any discount code you use, our handling fee, the order
            total, your order reference, the outcome of your payment, and the tracking number and delivery
            status our shipping partner sends back to us.
          </p>
          <h3>When you contact us</h3>
          <p>
            If you write to us, for example through the <a href="#/contact">Contact page</a>, we receive your
            name and email address, your phone number if you choose to share it, and whatever you tell us.
          </p>
          <h3>Technical details</h3>
          <p>
            Our hosting provider, Cloudflare, processes the IP address of your device and standard request
            details (such as your browser type, the page requested and the time of the request) whenever you
            use the website. We use the IP address to apply rate limits and protect the website from misuse.
          </p>
          <h3>What we do not collect</h3>
          <ul>
            <li>
              We do not use analytics services, advertising cookies or tracking pixels, and we do not follow you
              across other websites.
            </li>
            <li>
              Your answers in the &ldquo;Find your soap&rdquo; quiz stay in your browser. They are not saved and
              are not sent to us.
            </li>
            <li>
              The Contact page opens your own email app, so your message comes straight to us and not through a
              third-party form service.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: 'payment-details',
      title: 'Payment details',
      body: (
        <p>
          You pay through Cashfree Payments, our payment gateway, on its secure payment window. Your card
          number, CVV, UPI details and netbanking login go directly to Cashfree. They are never sent to us, and
          we do not store them. We receive only the outcome of the payment, a payment reference and the amount
          paid.
        </p>
      ),
    },
    {
      id: 'how-we-use',
      title: 'How we use your information',
      body: (
        <>
          <p>We use your information to:</p>
          <ul>
            <li>process your order, take payment and arrange delivery;</li>
            <li>check that your PIN code is genuine and matches the state you selected, so your parcel reaches you;</li>
            <li>
              keep you updated about your order, for example to confirm an address, share tracking details or
              sort out a delivery problem;
            </li>
            <li>handle returns, replacements, refunds, complaints and disputes;</li>
            <li>answer your questions when you contact us;</li>
            <li>keep the business, tax and accounting records that the law requires us to keep; and</li>
            <li>protect the website, our customers and our team from fraud and misuse.</li>
          </ul>
          <p>
            We use your information because you have given it to us for these purposes, by placing an order or
            by contacting us, or because the law requires or permits it. You can withdraw your consent at any
            time by writing to {mail}. This will not affect any order we have already processed, and we may
            still need to keep some records to meet our legal obligations.
          </p>
        </>
      ),
    },
    {
      id: 'cookies-and-storage',
      title: 'Cookies and browser storage',
      body: (
        <>
          <h3>Cookies</h3>
          <p>
            This website does not set cookies of its own, and we do not use cookies for advertising, analytics
            or profiling. Cashfree&rsquo;s payment window may set its own cookies so that it can take your
            payment securely, and our hosting provider may use a cookie when it needs to check that a visitor is
            a real person rather than an automated program. Those cookies are governed by the provider&rsquo;s
            own privacy policy.
          </p>
          <h3>Browser storage</h3>
          <p>To make the website work, your browser&rsquo;s local storage holds:</p>
          <ul>
            <li>your bag, so that it is still there when you come back; and</li>
            <li>
              a short-lived copy of the website&rsquo;s own public content, such as product names, prices and
              images, so that pages load faster.
            </li>
          </ul>
          <p>
            Neither contains personal information. When a member of our own team signs in to the shop&rsquo;s
            admin panel, a signed-in session token is also kept in that browser&rsquo;s local storage until it
            expires or they sign out.
          </p>
          <h3>Your choices</h3>
          <p>
            You can block cookies and delete website data in your browser settings. If you do, the website still
            works. Your bag will simply have been forgotten, so you will need to add items again.
          </p>
        </>
      ),
    },
    {
      id: 'sharing',
      title: 'Who we share your information with',
      body: (
        <>
          <p>
            We do not sell or rent your personal information. We share it only with the service providers we
            rely on to run the shop. Each one receives only what it needs, and handles it under its own privacy
            policy.
          </p>
          <table className="legal-table">
            <thead>
              <tr>
                <th scope="col">Service provider</th>
                <th scope="col">What they do</th>
                <th scope="col">What they receive</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  Cashfree Payments
                  <a href="https://www.cashfree.com/privacypolicy" target="_blank" rel="noopener noreferrer">
                    Privacy policy ↗
                  </a>
                </th>
                <td data-label="What they do">Takes your payment.</td>
                <td data-label="What they receive">
                  Your name, email address, mobile number, order reference and order amount.
                </td>
              </tr>
              <tr>
                <th scope="row">
                  Shiprocket and its courier partners
                  <a href="https://www.shiprocket.in/privacy-policy/" target="_blank" rel="noopener noreferrer">
                    Privacy policy ↗
                  </a>
                </th>
                <td data-label="What they do">Delivers your order.</td>
                <td data-label="What they receive">
                  Your name, delivery address, city, state, PIN code, email address and mobile number; the items
                  in your parcel and what you paid for them; and the weight and dimensions of your parcel.
                </td>
              </tr>
              <tr>
                <th scope="row">Postal PIN code directory (postalpincode.in)</th>
                <td data-label="What they do">
                  Checks that your PIN code is genuine and matches the state you selected.
                </td>
                <td data-label="What they receive">
                  Only your 6-digit PIN code. Your name, address and contact details are never sent to it.
                </td>
              </tr>
              <tr>
                <th scope="row">
                  Cloudflare
                  <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">
                    Privacy policy ↗
                  </a>
                </th>
                <td data-label="What they do">Hosts the website and stores our order and customer records.</td>
                <td data-label="What they receive">
                  The information you submit, together with technical details such as IP addresses, which are
                  processed to deliver and protect the website.
                </td>
              </tr>
            </tbody>
          </table>
          <p>These providers may process information on systems outside India.</p>
          <p>
            We may also disclose your information if the law, a court or a government authority requires it, or
            if we believe in good faith that it is necessary to protect our rights or someone&rsquo;s safety. If
            the business is ever transferred or merged with another organisation, our order records may transfer
            with it, subject to this policy.
          </p>
        </>
      ),
    },
    {
      id: 'retention',
      title: 'How long we keep your information',
      body: (
        <>
          <ul>
            <li>
              <strong>Orders and customer records.</strong> We keep these for as long as we need them to provide
              what you have asked for and to meet our legal, tax and accounting obligations.
            </li>
            <li>
              <strong>Orders that were not paid for.</strong> If you enter your details but do not complete the
              payment, we keep them so that your order can be confirmed if the payment succeeds shortly
              afterwards. You can ask us to delete them at any time.
            </li>
            <li>
              <strong>Messages you send us.</strong> We keep these for as long as we need to deal with your
              enquiry and to keep a record of it.
            </li>
            <li>
              <strong>Technical logs.</strong> Cloudflare keeps request logs for a short period for security and
              troubleshooting.
            </li>
          </ul>
          <p>
            When information is no longer needed, we delete it or remove the details that identify you. We may
            keep a copy where the law requires us to.
          </p>
        </>
      ),
    },
    {
      id: 'security',
      title: 'Keeping your information safe',
      body: (
        <>
          <p>
            The website uses HTTPS encryption throughout. Payments are taken by Cashfree on its secure payment
            window, and every payment is confirmed with Cashfree before we accept an order. Your order and
            customer records can be opened only through our admin panel, which is password-protected, is locked
            for a while after repeated failed sign-in attempts, and sits behind rate limits that hold back
            abnormal traffic.
          </p>
          <p>
            No way of sending or storing information is completely secure. If you think your information has
            been misused, please contact us straight away.
          </p>
        </>
      ),
    },
    {
      id: 'your-rights',
      title: 'Your rights',
      body: (
        <>
          <p>Under India&rsquo;s Digital Personal Data Protection Act, 2023 and other applicable law, you have the right to:</p>
          <ul>
            <li>ask what personal information we hold about you and how we have used it;</li>
            <li>ask us to correct information that is wrong or incomplete;</li>
            <li>ask us to erase your information;</li>
            <li>withdraw your consent to our use of your information;</li>
            <li>nominate someone to exercise these rights on your behalf if you are unable to; and</li>
            <li>raise a complaint about how we have handled your information.</li>
          </ul>
          <p>
            To use any of these rights, write to our Grievance Officer at {mail}. Please write from the email
            address you used for your order and include your order reference, so that we can be sure we are
            speaking to the right person. We will acknowledge your request within 48 hours and respond within
            30 days.
          </p>
          <p>
            We may not be able to delete information that the law requires us to keep, such as tax records, or
            information we still need to complete an order that is in progress. We will tell you if that is the
            case.
          </p>
          <p>If you are not satisfied with our response, you have the right to complain to the Data Protection Board of India.</p>
        </>
      ),
    },
    {
      id: 'marketing',
      title: 'Marketing',
      body: (
        <>
          <p>
            We do not currently send marketing messages through the website. If we introduce them, we will send
            them only to customers who have opted in, and every message will explain how to opt out. You can opt
            out at any time by writing to us.
          </p>
          <p>Order updates and other service messages are not marketing. We need to send them to deliver your order.</p>
        </>
      ),
    },
    {
      id: 'children',
      title: 'Children',
      body: (
        <p>
          The website is not intended for children under 18, and we do not knowingly collect their personal
          information. If you are under 18, please shop with a parent or guardian. If you believe a child has
          given us their information, contact us and we will delete it.
        </p>
      ),
    },
    {
      id: 'other-websites',
      title: 'Other websites',
      body: (
        <p>
          Our website links to other websites, such as Instagram and YouTube. This policy does not apply to
          them. Please read the privacy policy of any website you visit.
        </p>
      ),
    },
    {
      id: 'policy-changes',
      title: 'Changes to this policy',
      body: (
        <p>
          We may update this policy from time to time, for example if the law changes or if the way we work
          changes. The date at the top of this page shows when it was last updated. If we make a significant
          change, we will also draw your attention to it on the website.
        </p>
      ),
    },
    {
      id: 'privacy-contact',
      title: 'Contact us',
      body: (
        <>
          <p>
            For any question about this policy or your personal information, or to make a complaint, write to
            our Grievance Officer at {mail}. We will acknowledge complaints within 48 hours and resolve them
            within one month.
          </p>
          <p>
            You can also reach us through our <a href="#/contact">Contact page</a>.
          </p>
        </>
      ),
    },
  ];
}

function termsSections(email: string): LegalSection[] {
  const mail = <MailLink address={email} />;
  return [
    {
      id: 'about-terms',
      title: 'About these terms',
      body: (
        <>
          <p>
            These Terms of Service form the agreement between you and Gamanchi&rsquo;s (&ldquo;we&rdquo;,
            &ldquo;us&rdquo;) when you use gamanchis.com or buy our products. By using the website or placing an
            order, you agree to these terms. If you do not agree, please do not use the website.
          </p>
          <p>
            We sell and deliver within India only. These terms apply to orders placed on the website, and
            should be read together with our <a href="#/privacy">Privacy Policy</a>.
          </p>
        </>
      ),
    },
    {
      id: 'using-the-website',
      title: 'Using the website',
      body: (
        <>
          <p>You may browse the website and shop for your own personal use.</p>
          <p>When using the website, you agree not to:</p>
          <ul>
            <li>use it for any unlawful purpose;</li>
            <li>
              copy, scrape or harvest its content or data, including product details and prices, with
              automated tools;
            </li>
            <li>
              try to break or get around its security, including by probing for weaknesses or reaching the
              admin panel without permission;
            </li>
            <li>
              place an order using someone else&rsquo;s details, or pay with a card, account or UPI that you are
              not authorised to use;
            </li>
            <li>interfere with the proper working of the website, or overload it with automated requests;</li>
            <li>submit false or misleading information; or</li>
            <li>infringe our intellectual property or anyone else&rsquo;s.</li>
          </ul>
          <p>
            We may suspend the website or restrict access to it when we need to, for example for maintenance or
            if we suspect misuse, and we will restore it as soon as we reasonably can.
          </p>
        </>
      ),
    },
    {
      id: 'eligibility',
      title: 'Eligibility',
      body: (
        <p>
          You may place an order if you are 18 or older and legally able to enter into a contract. If you are
          under 18, a parent or guardian must place the order and pay for it. Orders can be delivered only to
          addresses within India.
        </p>
      ),
    },
    {
      id: 'our-products',
      title: 'Our products',
      body: (
        <>
          <p>
            Our soaps are handmade in small batches. Bars can therefore vary a little in colour, texture, scent,
            shape and weight from one batch to the next, and your bar may look slightly different from the
            photographs. It will always match the description on its product page and label.
          </p>
          <p>
            Each product page lists the weight, the ingredients and how to use the bar. Please read it before
            you buy, especially if you have sensitive skin or are allergic to any of the ingredients. Please
            also check the packaging for the manufacturing details and expiry date before use.
          </p>
          <p>
            We recommend trying a new soap on a small area of skin first. If redness, itching or irritation
            occurs, stop using the soap. If it continues, speak to a doctor.
          </p>
          <p>
            Product information on the website, including descriptions of how a soap feels on the skin, is for
            general information only. It is not medical advice, and it does not claim to diagnose, treat, cure
            or prevent any disease or skin condition. Results differ from person to person.
          </p>
          <p>
            We keep our range small, and items can sell out. If a product is shown as sold out, it cannot be
            ordered. We may limit how many of an item can be bought in one order.
          </p>
        </>
      ),
    },
    {
      id: 'prices-and-payment',
      title: 'Prices, discounts and payment',
      body: (
        <>
          <p>
            All prices are in Indian Rupees and include applicable taxes. The full amount you will pay, including
            any discount and our handling fee, is shown at checkout before you pay.
          </p>
          <p>
            Prices and offers can change. The price that applies to your order is the one shown at checkout
            when you place it.
          </p>
          <p>
            A handling and other fee of {formatPrice(HANDLING_AND_OTHER_FEE)} is added to every order. It appears
            as a separate line at checkout.
          </p>
          <p>
            Where we offer a discount code, you can enter it in the order summary at checkout. Only one code
            can be used per order. Codes cannot be exchanged for cash, and some have a minimum order value or a
            limited number of uses. We may deactivate a code at any time.
          </p>
          <p>
            You pay for your order in full at checkout, through our payment gateway, Cashfree Payments. Depending
            on what is offered in the payment window, you can pay by UPI, debit or credit card (including RuPay,
            Visa and Mastercard) or netbanking. We do not offer cash on delivery.
          </p>
          <p>
            Your payment is taken by Cashfree on its secure payment window. We never see or store your card, UPI
            or bank details.
          </p>
          <p>
            If your payment fails or is cancelled, no order is created. If money leaves your account but you do
            not see an order confirmation, any amount debited is usually returned automatically by your bank
            within a few working days. If it is not, contact us and we will help.
          </p>
        </>
      ),
    },
    {
      id: 'placing-an-order',
      title: 'Placing an order',
      body: (
        <>
          <p>Adding items to your bag does not reserve them and does not create an order.</p>
          <p>
            When you tap the pay button, you offer to buy the items in your bag. We accept your offer, and the
            contract between us is formed, when your payment is confirmed and the order confirmation appears
            with an order reference (for example #SOA10001).
          </p>
          <p>
            Please check your details carefully before you pay. You are responsible for giving a complete and
            accurate delivery address, mobile number and email address. If you spot a mistake, contact us
            straight away. We will always try to help, but we cannot guarantee that an order can be changed
            once it has been dispatched.
          </p>
          <p>
            Sometimes things go wrong on our side. We may decline or cancel an order, even after it has been paid
            for, if:
          </p>
          <ul>
            <li>an item is out of stock or otherwise unavailable;</li>
            <li>we have made a mistake in the price or description;</li>
            <li>your delivery address or PIN code cannot be served by our courier partners;</li>
            <li>your payment is declined, reversed, or flagged as fraudulent or unauthorised;</li>
            <li>
              something outside our control prevents us from fulfilling the order, such as a natural disaster,
              strike, epidemic or government restriction; or
            </li>
            <li>you have broken these terms.</li>
          </ul>
          <p>If we cancel a paid order, we will refund everything you paid, including the handling fee.</p>
        </>
      ),
    },
    {
      id: 'delivery',
      title: 'Delivery',
      body: (
        <>
          <p>
            We aim to dispatch your order within 1 to 2 working days of confirming it. Parcels are delivered by
            our shipping partner, Shiprocket, through one of its courier partners.
          </p>
          <p>
            How long delivery takes depends on your location and the courier. Any delivery time we mention is an
            estimate, not a promise.
          </p>
          <p>
            Shipping within India is free on all orders. If a shipping charge ever applies, we will show it at
            checkout before you pay.
          </p>
          <p>
            You can ask us for your tracking details at any time. Our courier partners may also send you
            tracking updates directly.
          </p>
          <p>
            Delays sometimes happen for reasons outside our control, such as severe weather, strikes, festival
            volumes, restrictions on movement or problems with a courier. If this happens, we will do all we
            reasonably can to get your order to you.
          </p>
          <p>
            If a courier cannot deliver because the address is incomplete or incorrect, or because you cannot be
            reached on the mobile number you gave, contact us. We will arrange re-delivery where we can. If the
            parcel comes back to us and has to be sent again, we may charge an additional shipping fee.
          </p>
          <p>
            Please check your parcel when it arrives, and tell us within 7 days if anything is missing, damaged
            or wrong.
          </p>
          <p>
            The products become yours, and are at your risk, when they are delivered to you or to someone at
            your address who accepts them.
          </p>
        </>
      ),
    },
    {
      id: 'cancellation',
      title: 'Cancelling an order',
      body: (
        <>
          <p>
            If you change your mind, contact us as soon as possible at {mail}, quoting your order reference.
          </p>
          <p>
            If your order has not yet been handed to the courier, we will cancel it and refund you in full,
            including the handling fee.
          </p>
          <p>
            Once an order has been picked up by the courier, it can no longer be cancelled. You can refuse to
            accept delivery, or accept it and return it under the next section. If you refuse delivery, we will
            refund you once the parcel is back with us.
          </p>
        </>
      ),
    },
    {
      id: 'returns-and-refunds',
      title: 'Returns, replacements and refunds',
      body: (
        <>
          <p>
            You can return unopened, unused bars within 7 days of delivery for any reason, provided they are in
            their original packaging and in the condition you received them. Because our soaps are a
            personal-care product, we cannot accept returns of bars that have been opened or used, unless they
            are faulty.
          </p>
          <p>
            If your order arrives damaged or faulty, or with the wrong or missing items, contact us within 7
            days of delivery. Send us your order reference and a photo of the item and its packaging. We will
            send you a replacement or refund you in full, and we will cover any cost of sending the item back
            to us.
          </p>
          <p>
            To start a return, write to {mail} with your order reference, the items you want to return and the
            reason. We will reply with the return address and instructions. Please do not send anything back
            before you hear from us, because we cannot accept a return that has not been confirmed.
          </p>
          <p>
            For a change-of-mind return, you pay the cost of return shipping. Please use a trackable service
            and pack the bars so they will not be damaged on the way, as we cannot be responsible for items
            that are lost or damaged before they reach us.
          </p>
          <p>
            Once your return has arrived and been checked, or for damaged, faulty or wrong items once we have
            approved your photos, we will refund you to the same payment method you used to order. Please allow
            7 to 10 working days for the refund to appear on your statement. Your bank or card issuer controls
            the final timing.
          </p>
          <p>
            Nothing in this section limits any right you have under the Consumer Protection Act, 2019 or other
            applicable law, including your right to a remedy for defective goods or deficient service.
          </p>
        </>
      ),
    },
    {
      id: 'contacting-you',
      title: 'Getting in touch with you',
      body: (
        <>
          <p>
            By placing an order, you agree that we may contact you by email, phone call or text message about
            your order. For example, we may do this to confirm your address, share tracking details, tell you
            about a delay or sort out a problem. These messages are a necessary part of fulfilling your order.
          </p>
          <p>
            We will send you marketing messages only if you have opted in to receive them. You can opt out at
            any time.
          </p>
          <p>
            Please make sure your email address and mobile number are correct, and that you can be reached on
            the day of delivery.
          </p>
        </>
      ),
    },
    {
      id: 'intellectual-property',
      title: 'Intellectual property',
      body: (
        <>
          <p>
            The website and everything on it, meaning the Gamanchi&rsquo;s name and logo, the writing,
            photographs, illustrations, graphics, page design and the software behind it, belongs to us or to
            people who have licensed it to us. It is protected by Indian and international intellectual property
            law.
          </p>
          <p>
            You may view the website, print a copy for your own records and use it to shop. You may not
            otherwise copy, reproduce, republish, download, sell or use any of this content, including our
            product photographs and descriptions, for a commercial purpose without our written consent.
          </p>
          <p>The names and logos of Cashfree, Shiprocket and others belong to their respective owners.</p>
        </>
      ),
    },
    {
      id: 'third-party-services',
      title: 'Third-party services',
      body: (
        <>
          <p>
            Your payment is processed by Cashfree Payments, and your order is delivered by Shiprocket and its
            courier partners. These are independent companies, and their own terms and privacy policies apply
            to the services they provide. You can read them on their websites:{' '}
            <a href="https://www.cashfree.com/tnc" target="_blank" rel="noopener noreferrer">
              Cashfree terms
            </a>{' '}
            and{' '}
            <a href="https://www.cashfree.com/privacypolicy" target="_blank" rel="noopener noreferrer">
              privacy policy
            </a>
            ;{' '}
            <a href="https://www.shiprocket.in/terms-conditions/" target="_blank" rel="noopener noreferrer">
              Shiprocket terms and conditions
            </a>{' '}
            and{' '}
            <a href="https://www.shiprocket.in/privacy-policy/" target="_blank" rel="noopener noreferrer">
              privacy policy
            </a>
            .
          </p>
          <p>
            We remain responsible for fulfilling your order. If something goes wrong with a payment or a
            delivery, contact us and we will work with the provider to put it right.
          </p>
        </>
      ),
    },
    {
      id: 'liability',
      title: 'Limitation of liability',
      body: (
        <>
          <p>
            We work hard to keep the website accurate and available, but we cannot promise that it will never
            be interrupted or that it will be free of errors, viruses or other harmful components.
          </p>
          <p>
            To the fullest extent permitted by law, we are not responsible for any loss that was not a
            foreseeable result of our failing to keep to these terms. This includes indirect or consequential
            loss, and loss of profit, revenue, business, goodwill, anticipated savings or data.
          </p>
          <p>
            To the fullest extent permitted by law, our total liability to you in connection with any order
            will not exceed the amount you paid for that order.
          </p>
          <p>Nothing in these terms excludes or limits:</p>
          <ul>
            <li>our liability for death or personal injury, or for damage to your property, caused by a defective product;</li>
            <li>
              our liability to you as a consumer under the Consumer Protection Act, 2019, including under its
              provisions on product liability and unfair contracts; or
            </li>
            <li>any liability that the law does not allow us to exclude or limit.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'your-responsibility',
      title: 'Your responsibility',
      body: (
        <p>
          To the extent permitted by law, you agree to cover our reasonable losses, costs and expenses where
          they arise from your unlawful or unauthorised use of the website, or from your breach of these terms.
        </p>
      ),
    },
    {
      id: 'governing-law',
      title: 'Governing law and disputes',
      body: (
        <>
          <p>These terms are governed by the laws of India.</p>
          <p>
            If you have a complaint, please contact us first. Most problems are sorted out quickly that way,
            and the next section tells you how to reach us.
          </p>
          <p>
            If we cannot resolve a dispute between us, it will be subject to the jurisdiction of the competent
            courts in India. As a consumer, you also have the right to approach a Consumer Commission with the
            appropriate jurisdiction under the Consumer Protection Act, 2019.
          </p>
        </>
      ),
    },
    {
      id: 'terms-contact',
      title: 'Contact us and grievances',
      body: (
        <>
          <p>
            For order questions, cancellations, returns or complaints, write to our Grievance Officer at {mail}.
          </p>
          <p>
            In line with the Consumer Protection (E-Commerce) Rules, 2020, we will acknowledge your complaint
            within 48 hours and resolve it within one month.
          </p>
          <p>
            You can also reach us through our <a href="#/contact">Contact page</a>.
          </p>
        </>
      ),
    },
    {
      id: 'terms-changes',
      title: 'Changes to these terms',
      body: (
        <p>
          We may change these terms from time to time, for example if the law changes or if the way the shop
          works changes. The date at the top of this page shows when they were last changed. The terms that
          apply to your order are the ones in force when you placed it.
        </p>
      ),
    },
    {
      id: 'general',
      title: 'General',
      body: (
        <>
          <p>
            <strong>If part of these terms is invalid.</strong> If a court or authority decides that any part of
            these terms is invalid or cannot be enforced, the rest of the terms remain in full force.
          </p>
          <p>
            <strong>If we do not insist on a term.</strong> If we do not hold you to a term on one occasion, it
            does not mean we have given up that term.
          </p>
          <p>
            <strong>The whole agreement.</strong> These terms, together with the Privacy Policy and the product
            and delivery information on the website, form the entire agreement between us about your use of the
            website and your orders.
          </p>
          <p>
            <strong>Events outside our control.</strong> We are not liable for a delay or failure to meet our
            obligations where it is caused by an event outside our reasonable control. If this happens, we will
            do all we reasonably can to limit the effect on you, and if we cannot fulfil your order you will be
            refunded in full.
          </p>
        </>
      ),
    },
  ];
}

function LegalPage({
  eyebrow,
  title,
  lead,
  summary,
  sections,
  related,
}: {
  eyebrow: string;
  title: ReactNode;
  lead: string;
  summary: readonly string[];
  sections: readonly LegalSection[];
  related: { href: string; label: string };
}) {
  const tocRef = useRef<HTMLDetailsElement>(null);

  // The contents list is open beside the text on wide screens, and starts
  // collapsed on narrow ones so it doesn't push the document down the page.
  useEffect(() => {
    if (tocRef.current) tocRef.current.open = window.matchMedia('(min-width: 861px)').matches;
  }, []);

  return (
    <PageShell>
      <p className="info-eyebrow">{eyebrow}</p>
      <h1 className="info-title">{title}</h1>
      <p className="info-lead">{lead}</p>
      <p className="legal-updated">Last updated {LAST_UPDATED}</p>

      <section className="legal-summary" aria-labelledby="legal-summary-title">
        <h2 id="legal-summary-title">The short version</h2>
        <ul>
          {summary.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>

      <div className="legal-layout">
        <nav className="legal-toc" aria-label="On this page">
          <details ref={tocRef} open>
            <summary>
              <h2>On this page</h2>
              <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" />
            </summary>
            <ol>
              {sections.map((section, index) => (
                <li key={section.id}>
                  <button type="button" onClick={() => jumpTo(section.id)}>
                    <span aria-hidden="true">{index + 1}</span>
                    {section.title}
                  </button>
                </li>
              ))}
            </ol>
          </details>
        </nav>

        <div className="legal-body">
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              className="legal-section"
              aria-labelledby={`${section.id}-title`}
            >
              <h2 id={`${section.id}-title`} tabIndex={-1}>
                <span className="legal-section-num" aria-hidden="true">
                  {index + 1}
                </span>
                {section.title}
              </h2>
              {section.body}
            </section>
          ))}
        </div>
      </div>

      <div className="info-actions">
        <a className="pill-btn dark" href={related.href}>
          {related.label} <ArrowRight size={14} />
        </a>
        <a className="pill-btn outline-dark" href="#/contact">
          CONTACT US <ArrowRight size={14} />
        </a>
      </div>
    </PageShell>
  );
}

export function PrivacyPage() {
  const content = useContent();
  return (
    <LegalPage
      eyebrow="HOW WE HANDLE YOUR INFORMATION"
      title={
        <>
          Privacy <em>Policy.</em>
        </>
      }
      lead="What we collect when you shop with Gamanchi's, why we need it, who we share it with, and how you stay in control."
      summary={[
        'We ask only for what we need to deliver your order: your name, contact details and address.',
        'We never see your card or UPI details. Payments are handled by Cashfree.',
        'We do not use advertising cookies or analytics trackers, and we never sell your information.',
        'You can ask us at any time to see, correct or delete your information.',
      ]}
      sections={privacySections(content.brand.supportEmail)}
      related={{ href: '#/terms', label: 'READ THE TERMS OF SERVICE' }}
    />
  );
}

export function TermsPage() {
  const content = useContent();
  return (
    <LegalPage
      eyebrow="THE RULES FOR SHOPPING WITH US"
      title={
        <>
          Terms of <em>Service.</em>
        </>
      }
      lead="These terms govern your use of gamanchis.com and everything you buy from us. We have written them to be read, so please take a moment."
      summary={[
        'We deliver within India only, and shipping is free.',
        'You pay in full through Cashfree. We never see your card or UPI details.',
        'Unopened bars can be returned within 7 days of delivery.',
        'Nothing in these terms takes away your rights as a consumer under Indian law.',
      ]}
      sections={termsSections(content.brand.supportEmail)}
      related={{ href: '#/privacy', label: 'READ THE PRIVACY POLICY' }}
    />
  );
}
