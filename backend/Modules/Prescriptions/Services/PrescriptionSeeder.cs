using FaydaHealth.Prescriptions.Models;
using FaydaHealth.Prescriptions.DTOs;
using Microsoft.EntityFrameworkCore;

namespace FaydaHealth.Prescriptions.Services;

/// <summary>
/// Demo data (no real patient data). Seeds one OPEN prescription (warfarin, FR-603/604
/// demo) for the pharmacist work list — only when the Pharmacy module itself is stubbed
/// (PeerStubs:Drugs=true), because the item references the deterministic stub drug ids.
/// With the real Pharmacy module running, prescriptions are created through the API and
/// nothing is seeded.
/// </summary>
public static class PrescriptionSeeder
{
    // Same deterministic ids as Services/PeerStubs.cs StubDrugApi.
    public static readonly Guid WarfarinStubId = Guid.Parse("33333333-3333-3333-3333-333333333333");

    public const string DemoPatientId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

    public static async Task SeedAsync(PrescriptionDbContext db, bool stubDrugsEnabled)
    {
        if (!stubDrugsEnabled || await db.Prescriptions.AnyAsync()) return;

        db.Prescriptions.Add(new Prescription
        {
            PatientId = Guid.Parse(DemoPatientId),
            DoctorId = Guid.Parse("00000000-0000-0000-0000-000000000002"),
            VisitId = Guid.NewGuid(),
            FacilityId = Guid.Parse("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"),
            PatientName = "Abebe Kebede",
            DoctorName = "Dr. Sara Tesfaye",
            Status = PrescriptionStatus.Open,          // FR-503 lifecycle starts here
            IssuedAtUtc = DateTime.UtcNow.AddDays(-3),
            ExpiresAtUtc = DateTime.UtcNow.AddDays(4),
            Notes = "Anticoagulation maintenance",
            Items =
            {
                new PrescriptionItem
                {
                    DrugId = WarfarinStubId,
                    DrugName = "Warfarin",             // FR-501 snapshot
                    Strength = "5 mg",
                    Form = "tablet",
                    AtcCode = "B01AA03",
                    Dose = "5 mg",
                    Frequency = "once daily",
                    DurationDays = 7,
                    Quantity = 7,
                    DispensedQuantity = 0,
                    Instructions = "Take at the same time each evening; monitor INR.",
                    MaxRefills = 0
                }
            }
        });

        await db.SaveChangesAsync();
    }

    /// <summary>Snapshot of a Pharmacy-module catalog entry used to seed the integrated
    /// development demo prescription (real drug ids so dispensing moves real stock).</summary>
    public sealed record DemoDrugSnapshot(
        Guid Id,
        string Name,
        string Strength,
        string Form,
        string AtcCode,
        int RefillLimit,
        int MaxQuantityPerLine);

    /// <summary>Integrated-demo seed: one OPEN prescription for the seeded patient using
    /// real catalog drugs from the Pharmacy module, so the pharmacy/pharmacist work list,
    /// dispensing and medication history screens work end to end.</summary>
    public static async Task SeedIntegrationDemoAsync(
        PrescriptionDbContext db,
        IReadOnlyList<DemoDrugSnapshot> drugs,
        Guid patientId,
        string patientName,
        Guid doctorId,
        string doctorName,
        Guid facilityId,
        Guid visitId)
    {
        if (await db.Prescriptions.AnyAsync(p => p.PatientId == patientId)) return;

        var items = new List<PrescriptionItem>();
        var amoxicillin = drugs.FirstOrDefault(d => d.Name.Equals("Amoxicillin", StringComparison.OrdinalIgnoreCase));
        if (amoxicillin is not null)
        {
            items.Add(new PrescriptionItem
            {
                DrugId = amoxicillin.Id,
                DrugName = amoxicillin.Name,
                Strength = amoxicillin.Strength,
                Form = amoxicillin.Form,
                AtcCode = amoxicillin.AtcCode,
                Dose = "1 capsule",
                Frequency = "3 times a day",
                DurationDays = 7,
                Quantity = Math.Min(21, amoxicillin.MaxQuantityPerLine),
                Instructions = "Take after food with water.",
                MaxRefills = Math.Min(1, amoxicillin.RefillLimit)
            });
        }

        var paracetamol = drugs.FirstOrDefault(d => d.Name.Equals("Paracetamol", StringComparison.OrdinalIgnoreCase));
        if (paracetamol is not null)
        {
            items.Add(new PrescriptionItem
            {
                DrugId = paracetamol.Id,
                DrugName = paracetamol.Name,
                Strength = paracetamol.Strength,
                Form = paracetamol.Form,
                AtcCode = paracetamol.AtcCode,
                Dose = "1 tablet",
                Frequency = "3 times a day as needed",
                DurationDays = 5,
                Quantity = Math.Min(15, paracetamol.MaxQuantityPerLine),
                Instructions = "Take for fever or pain; maximum 3 per day.",
                MaxRefills = Math.Min(2, paracetamol.RefillLimit)
            });
        }

        if (items.Count == 0) return;

        var now = DateTime.UtcNow;
        db.Prescriptions.Add(new Prescription
        {
            PatientId = patientId,
            DoctorId = doctorId,
            VisitId = visitId,
            FacilityId = facilityId,
            PatientName = patientName,
            DoctorName = doctorName,
            Status = PrescriptionStatus.Open,
            IssuedAtUtc = now.AddHours(-2),
            ExpiresAtUtc = now.AddDays(14),
            Notes = "Acute upper respiratory infection — symptomatic treatment.",
            Items = items
        });

        await db.SaveChangesAsync();
    }
}
