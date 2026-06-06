package com.heartcareir;

import org.apache.lucene.analysis.standard.StandardAnalyzer;
import org.apache.lucene.document.*;
import org.apache.lucene.index.IndexWriter;
import org.apache.lucene.index.IndexWriterConfig;
import org.apache.lucene.store.FSDirectory;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import com.opencsv.CSVReader;
import java.io.*;
import java.nio.file.Paths;

public class LuceneIndexer {

    public static void main(String[] args) {

        String csvFile = "metadata.csv";
        String indexPath = "index";

        try {

            FSDirectory directory =
                    FSDirectory.open(Paths.get(indexPath));

            StandardAnalyzer analyzer =
                    new StandardAnalyzer();

            IndexWriterConfig config =
                    new IndexWriterConfig(analyzer);

            IndexWriter writer =
                    new IndexWriter(directory, config);

            CSVReader reader =
                    new CSVReader(
                            new FileReader(csvFile));

            String[] data;


            reader.readNext();

            int count = 0;

            while ((data = reader.readNext()) != null) {



                if (data.length < 4) {
                    System.out.println("Skipping invalid row: " + data);
                    continue;
                }

                String docId = data[0].trim();

                String pdfPath =
                        "pdfs/doc" + docId + ".pdf";

                File pdfFile = new File(pdfPath);

                if (!pdfFile.exists()) {

                    System.out.println(
                            "PDF not found: " + pdfPath);

                    continue;
                }

                PDDocument pdf =
                        Loader.loadPDF(pdfFile);

                PDFTextStripper stripper =
                        new PDFTextStripper();

                String pdfText =
                        stripper.getText(pdf);

                pdf.close();

                System.out.println("\nPDF: " + pdfPath);
                System.out.println("Characters: " + pdfText.length());

                if (pdfText.length() > 100) {
                    System.out.println(
                            pdfText.substring(0, 100));
                }

                System.out.println(
                        "--------------------------------");

                Document doc = new Document();

                doc.add(new StringField(
                        "docId",
                        docId,
                        Field.Store.YES));

                doc.add(new TextField(
                        "title",
                        data[1].trim(),
                        Field.Store.YES));

                doc.add(new StringField(
                        "source",
                        data[2].trim(),
                        Field.Store.YES));

                doc.add(new StringField(
                        "type",
                        data[3].trim(),
                        Field.Store.YES));

                doc.add(new StringField(
                        "year",
                        data[4].trim(),
                        Field.Store.YES));

                doc.add(new StringField(
                        "path",
                        pdfPath,
                        Field.Store.YES));

                doc.add(new TextField(
                        "contents",
                        pdfText,
                        Field.Store.YES));

                writer.addDocument(doc);

                count++;

                System.out.println(
                        "Indexed: " + pdfPath);
            }

            reader.close();
            writer.close();

            System.out.println("\nIndexed documents: " + count);

            System.out.println("Index created successfully!");


        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}