/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export default function App() {
  return (
    <main className="fixed inset-0 w-screen h-screen bg-[#040b18] overflow-hidden">
      <iframe
        src="/mathcodes.html"
        title="العمليات الحسابية · رموز الرياضيات"
        className="w-full h-full border-0 block"
        allow="fullscreen; autoplay"
        allowFullScreen
      />
    </main>
  );
}
