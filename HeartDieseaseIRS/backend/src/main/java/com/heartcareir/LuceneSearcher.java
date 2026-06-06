package com.heartcareir;

import org.apache.lucene.analysis.standard.StandardAnalyzer;
import org.apache.lucene.document.Document;
import org.apache.lucene.index.DirectoryReader;
import org.apache.lucene.queryparser.classic.MultiFieldQueryParser;
import org.apache.lucene.search.*;
import org.apache.lucene.store.FSDirectory;

import java.nio.file.Paths;
import java.util.HashMap;
import java.util.Map;
import java.util.Scanner;

public class LuceneSearcher {

    public static void main(String[] args) {

        try {

            Scanner scanner =
                    new Scanner(System.in);

            System.out.print(
                    "Enter search query: ");

            String queryText =
                    scanner.nextLine();

            FSDirectory directory =
                    FSDirectory.open(
                            Paths.get("index"));

            DirectoryReader reader =
                    DirectoryReader.open(directory);

            IndexSearcher searcher =
                    new IndexSearcher(reader);

            StandardAnalyzer analyzer =
                    new StandardAnalyzer();

            String[] fields = {
                    "title",
                    "contents"
            };

            Map<String, Float> boosts =
                    new HashMap<>();

            boosts.put("title", 5.0f);
            boosts.put("contents", 1.0f);

            MultiFieldQueryParser parser =
                    new MultiFieldQueryParser(
                            fields,
                            analyzer,
                            boosts);

            Query query =
                    parser.parse(queryText);

            TopDocs results =
                    searcher.search(query, 10);

            System.out.println(
                    "\nFound "
                            + results.totalHits.value
                            + " result(s)\n");

            for (ScoreDoc scoreDoc :
                    results.scoreDocs) {

                Document doc =
                        searcher.doc(scoreDoc.doc);

                System.out.println(
                        "Title  : "
                                + doc.get("title"));

                System.out.println(
                        "Source : "
                                + doc.get("source"));

                System.out.println(
                        "Type   : "
                                + doc.get("type"));

                System.out.println(
                        "Year   : "
                                + doc.get("year"));

                System.out.println(
                        "File   : "
                                + doc.get("path"));

                String content =
                        doc.get("contents");

                if(content != null){

                    String snippet =
                            content.length() > 250
                                    ? content.substring(0,250)
                                    : content;

                    System.out.println(
                            "Snippet: "
                                    + snippet.replace("\n"," "));
                }

                System.out.println(
                        "Score  : "
                                + scoreDoc.score);

                System.out.println(
                        "-----------------------------------");
            }

            reader.close();

        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}