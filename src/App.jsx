import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PdfAnnotator } from 'inklayer-react';
import 'inklayer-react/style';

export default function App() {
  const [searchParams] = useSearchParams();

  const [initialAnnotations, setInitialAnnotations] = useState([]);
  const [isLoadingAnnotations, setIsLoadingAnnotations] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // State untuk mengontrol URL PDF dinamis agar memicu reload bersih internal InkLayer
  const [activePdfUrl, setActivePdfUrl] = useState('');

  const pdfUrl = searchParams.get('pdf');
  const documentId = searchParams.get('id');

  const BASE_APPSCRIPT_URL =
    'https://script.google.com/macros/s/AKfycbz_gCvSskNtILt4nDdw7bC9JyVM2FbkpK6G1AOvbpfejLiqrG6IV7fATeCNJmrALOHK/exec';

  const currentUser = {
    id: 'user-01',
    name: 'Developer Tester',
  };

  // [GET] Mengambil Annotations dari Apps Script saat awal masuk
  useEffect(() => {
    if (!documentId || !pdfUrl) return;

    setIsLoadingAnnotations(true);
    fetch(`${BASE_APPSCRIPT_URL}?id=${documentId}`, { method: 'GET' })
      .then((res) => res.json())
      .then((response) => {
        if (response && response.status === 'success' && response.data) {
          let rawComments = response.data.comments;

          if (rawComments && rawComments !== '') {
            let firstParse = JSON.parse(rawComments);

            if (firstParse && firstParse.comments) {
              let innerComments = firstParse.comments;
              if (typeof innerComments === 'string') {
                const finalArray = JSON.parse(innerComments);
                setInitialAnnotations(
                  Array.isArray(finalArray) ? finalArray : [],
                );
              } else if (Array.isArray(innerComments)) {
                setInitialAnnotations(innerComments);
              }
            } else {
              setInitialAnnotations(
                Array.isArray(firstParse) ? firstParse : [],
              );
            }
          } else {
            setInitialAnnotations([]);
          }
        }

        // Pasang URL PDF asli ke state aktif setelah data dianotasi siap di memori
        setActivePdfUrl(pdfUrl);
      })
      .catch((err) => {
        console.error('Gagal mengambil anotasi:', err);
        setInitialAnnotations([]);
        setActivePdfUrl(pdfUrl); // Tetap load PDF walau gagal ambil komen
      })
      .finally(() => {
        setIsLoadingAnnotations(false);
      });
  }, [documentId, pdfUrl]);

  // [POST] Simpan data komentar baru
  const handleSave = async (annotations) => {
    if (!documentId) {
      alert('Gagal menyimpan: Parameter ID tidak ditemukan pada URL.');
      return;
    }

    setIsSaving(true);

    try {
      const payload = {
        id: documentId,
        comments: JSON.stringify(annotations),
      };

      await fetch(`${BASE_APPSCRIPT_URL}?id=${documentId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
        },
        body: JSON.stringify(payload),
      });

      // 1. Update data anotasi terbaru ke memori lokal
      setInitialAnnotations(annotations);

      // 2. SOLUSI JITU: Paksa InkLayer reload PDF-nya secara bersih dengan memanipulasi string URL.
      // Kita tambahkan query parameter timestamp palsu (_t) agar InkLayer menganggap ini file baru,
      // sehingga dia merender ulang canvas dan mengunci data 'initialAnnotations' terbaru tanpa freeze.
      const separator = pdfUrl.includes('?') ? '&' : '?';
      setActivePdfUrl(`${pdfUrl}${separator}_t=${new Date().getTime()}`);

      alert('Anotasi dan komentar berhasil disimpan ke Google Sheets!');
    } catch (error) {
      console.error('Gagal menyimpan ke Apps Script:', error);
      alert('Terjadi kesalahan saat mengunggah data ke server.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!pdfUrl || !documentId) {
    return (
      <div
        style={{
          padding: '40px',
          fontFamily: 'sans-serif',
          textAlign: 'center',
        }}
      >
        <h2>InkLayer PDF Annotator</h2>
        <p style={{ color: '#666' }}>
          Aplikasi membutuhkan query parameter <b>pdf</b> dan <b>id</b>.
        </p>
      </div>
    );
  }

  // Loading screen utama agar proses sync awal dari Google Sheet bersih
  if (isLoadingAnnotations || !activePdfUrl) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          width: '100vw',
          height: '100vh',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              border: '4px solid #f3f3f3',
              borderTop: '4px solid #6e56cf',
              borderRadius: '50%',
              width: '30px',
              height: '30px',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 10px auto',
            }}
          ></div>
          <p style={{ color: '#555' }}>
            Sinkronisasi data dengan Google Sheets...
          </p>
          <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Loading Overlay saat proses Save */}
      {isSaving && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            fontFamily: 'sans-serif',
            color: 'white',
          }}
        >
          <div
            style={{
              textAlign: 'center',
              backgroundColor: '#1e1e24',
              padding: '20px 40px',
              borderRadius: '8px',
            }}
          >
            <div
              style={{
                border: '3px solid rgba(255,255,255,0.2)',
                borderTop: '3px solid #6e56cf',
                borderRadius: '50%',
                width: '24px',
                height: '24px',
                animation: 'spin 1s linear infinite',
                margin: '0 auto 12px auto',
              }}
            ></div>
            <span style={{ fontSize: '14px', fontWeight: '500' }}>
              Menyimpan ke Google Sheets...
            </span>
          </div>
        </div>
      )}

      <PdfAnnotator
        title={`Dokumen ID: ${documentId}`}
        url={activePdfUrl} // Menggunakan URL dinamis hasil manipulasi timestamp
        user={currentUser}
        appearance='auto'
        theme='violet'
        locale='en-US'
        initialAnnotations={initialAnnotations} // Disuplai sejak milidetik pertama PDF dimuat
        defaultShowAnnotationsSidebar={true}
        onSave={handleSave}
      />
    </div>
  );
}
