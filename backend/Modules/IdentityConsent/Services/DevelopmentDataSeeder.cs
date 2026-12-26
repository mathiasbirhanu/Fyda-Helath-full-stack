using FaydHealth.Api.Modules.IdentityConsent.Models;
using FaydHealth.Api.Modules.IdentityConsent.Services;
using FydaHealth.Api.Modules.ClinicalRecords.Services;
using ClinicalPatient = FydaHealth.Api.Modules.Intake.Models.Patient;

namespace FaydHealth.Api.Modules.IdentityConsent.Services;

public sealed class DevelopmentDataSeeder(
    IStaffUserStore staffUserStore,
    IPatientStore patientStore,
    InMemoryStore clinicalStore,
    IPasswordHasher passwordHasher)
{
    public static readonly Guid FacilityId = Guid.Parse("6a1f7c1e-5b3a-4f9e-9c25-0f0a5d8b1a11");
    public const string FacilityName = "Fyda Health Central";

    // Deterministic patient ids so the Dev 1 (identity), Dev 3 (intake/clinical) and
    // Dev 4 (prescriptions) modules all refer to the same seeded people.
    public static readonly Guid AlmazPatientId = Guid.Parse("10000000-0000-4000-8000-000000000001");
    public static readonly Guid DawitPatientId = Guid.Parse("10000000-0000-4000-8000-000000000002");

    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        if ((await staffUserStore.ListAsync(cancellationToken)).Count == 0)
        {
            var passwordHash = passwordHasher.Hash("Passw0rd!");
            var staff = new (string FullName, string Phone, string Role)[]
            {
                ("Dr. Selam Tesfaye", "0911000001", Shared.Authorization.AuthorizationRoles.Doctor),
                ("Nurse Hana Girma", "0911000002", Shared.Authorization.AuthorizationRoles.Nurse),
                ("Lab Tech Yonas Alemu", "0911000003", Shared.Authorization.AuthorizationRoles.LabTechnician),
                ("Pharmacist Meron Bekele", "0911000004", Shared.Authorization.AuthorizationRoles.Pharmacist),
                ("Admin Dawit Haile", "0911000005", Shared.Authorization.AuthorizationRoles.FacilityAdmin),
                ("Super Admin", "0911000006", Shared.Authorization.AuthorizationRoles.Admin)
            };

            foreach (var person in staff)
            {
                await staffUserStore.AddAsync(new StaffUser
                {
                    FullName = person.FullName,
                    PhoneNumber = person.Phone,
                    PasswordHash = passwordHash,
                    Role = person.Role,
                    FacilityId = FacilityId
                }, cancellationToken);
            }
        }

        await SeedPatientAsync(
            AlmazPatientId, "3078213602903794", "Almaz Bekele",
            new DateOnly(1992, 3, 11), "Female", "0911223344", "Addis Ababa", cancellationToken);
        await SeedPatientAsync(
            DawitPatientId, "6250724964867341", "Dawit Tesfaye",
            new DateOnly(1988, 7, 2), "Male", "0911556677", "Oromia", cancellationToken);
    }

    private async Task SeedPatientAsync(
        Guid patientId,
        string faydaId,
        string fullName,
        DateOnly dateOfBirth,
        string sex,
        string phone,
        string region,
        CancellationToken cancellationToken)
    {
        if (await patientStore.FindByFaydaIdAsync(faydaId, cancellationToken) is null)
        {
            await patientStore.AddAsync(new Patient
            {
                Id = patientId,
                FaydaId = faydaId,
                FullName = fullName,
                DateOfBirth = dateOfBirth,
                Sex = sex,
                Phone = phone,
                Region = region
            }, cancellationToken);
        }

        // Mirror into the Dev 3 intake store so /api/v1/patients/lookup and the
        // clinical/intake endpoints can see the same people and ids.
        lock (clinicalStore.SyncRoot)
        {
            if (clinicalStore.Patients.All(patient => patient.PatientId != patientId))
            {
                clinicalStore.Patients.Add(new ClinicalPatient
                {
                    PatientId = patientId,
                    FaydaId = faydaId,
                    FullName = fullName,
                    DateOfBirth = dateOfBirth,
                    Sex = sex,
                    Phone = phone,
                    Region = region
                });
            }
        }
    }
}
