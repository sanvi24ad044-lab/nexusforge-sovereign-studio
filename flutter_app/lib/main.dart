import 'package:flutter/material.dart';

void main() => runApp(const NexusForgeMobileApp());

class NexusForgeMobileApp extends StatelessWidget {
  const NexusForgeMobileApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NexusForge Sovereign Mobile',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: const Color(0xFF05050A),
        colorScheme: const ColorScheme.dark(primary: Color(0xFF6366F1)),
      ),
      home: Scaffold(
        appBar: AppBar(title: const Text('NexusForge Sovereign Companion')),
        body: const Center(
          child: Padding(
            padding: EdgeInsets.all(24.0),
            child: Text(
              'Connected to NexusForge Sovereign Studio • Supabase RLS & Multi-Agent Ready',
              textAlign: TextAlign.center,
            ),
          ),
        ),
      ),
    );
  }
}
