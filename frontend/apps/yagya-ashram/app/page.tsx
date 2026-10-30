import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-orange-600 text-white py-6 shadow-md">
        <div className="container mx-auto px-4 flex justify-between items-center">
          <h1 className="text-3xl font-bold">यज्ञ आश्रम</h1>
          <nav>
            <ul className="flex space-x-6 gap-4">
              <li><Link href="/" className="hover:text-orange-200 transition">मुख पृष्ठ</Link></li>
              <li><Link href="#about" className="hover:text-orange-200 transition">हमारे बारे में</Link></li>
              <li><Link href="/auth" className="hover:text-orange-200 transition font-semibold bg-white text-orange-600 px-4 py-2 rounded">लॉग इन / साइन अप</Link></li>
            </ul>
          </nav>
        </div>
      </header>

      <main className="flex-grow">
        <section className="bg-orange-50 py-20 text-center">
          <div className="container mx-auto px-4">
            <h2 className="text-5xl font-extrabold text-gray-800 mb-6">यज्ञ आश्रम में आपका स्वागत है</h2>
            <p className="text-xl text-gray-600 mb-10 max-w-2xl mx-auto">
              वैदिक परंपराओं, सनातन धर्म के मूल्यों और आध्यात्मिक शांति का केंद्र।
              हमारे आश्रम में जुड़कर जीवन का सच्चा मार्ग खोजें।
            </p>
            <Link href="/auth" className="bg-orange-600 text-white px-8 py-3 rounded-full text-lg font-bold hover:bg-orange-700 transition shadow-lg">
              हमसे जुड़ें
            </Link>
          </div>
        </section>

        <section id="about" className="py-16">
          <div className="container mx-auto px-4 text-center">
            <h3 className="text-3xl font-bold text-gray-800 mb-8">हमारा उद्देश्य</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="p-6 bg-white rounded-lg shadow">
                <h4 className="text-xl font-semibold text-orange-600 mb-3">वैदिक शिक्षा</h4>
                <p className="text-gray-600">प्राचीन वेदों और शास्त्रों का गहन अध्ययन एवं अध्यापन।</p>
              </div>
              <div className="p-6 bg-white rounded-lg shadow">
                <h4 className="text-xl font-semibold text-orange-600 mb-3">यज्ञ एवं अनुष्ठान</h4>
                <p className="text-gray-600">विश्व शांति और कल्याण के लिए नियमित यज्ञ और धार्मिक अनुष्ठान।</p>
              </div>
              <div className="p-6 bg-white rounded-lg shadow">
                <h4 className="text-xl font-semibold text-orange-600 mb-3">आध्यात्मिक विकास</h4>
                <p className="text-gray-600">ध्यान, योग और साधना के माध्यम से आत्म-कल्याण का मार्ग।</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-gray-800 text-white py-8 text-center">
        <div className="container mx-auto px-4">
          <p>© {new Date().getFullYear()} यज्ञ आश्रम (नवसङ्गणकः मल्टीवेंचर्स)। सर्वाधिकार सुरक्षित।</p>
        </div>
      </footer>
    </div>
  );
}
